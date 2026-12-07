import Stripe from "stripe";
import { getDashboardAdminUser } from "@/lib/dashboardAdminAuth";
import { getSystemSettings } from "@/lib/systemSettings";
import SystemSettings from "@/models/SystemSettings";

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  return secretKey ? new Stripe(secretKey) : null;
}

function getAppUrl() {
  const value = process.env.APP_URL;
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function formatPrice(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format((amount || 0) / 100);
}

function getInterval(price) {
  const interval = price.recurring?.interval;
  if (!interval) return "";
  const count = price.recurring.interval_count || 1;
  return `${count > 1 ? `${count} ` : ""}${interval}${count > 1 ? "s" : ""}`;
}

export async function GET(request) {
  const authorization = await getDashboardAdminUser(request);
  if (authorization.response) return authorization.response;

  try {
    const settings = await getSystemSettings();
    const stripe = getStripeClient();
    const priceId = process.env.STRIPE_PRICE_ID;
    if (!stripe || !priceId) {
      return Response.json({
        configured: false,
        customerReady: false,
        subscription: null,
        invoices: [],
      });
    }

    const price = await stripe.prices.retrieve(priceId, { expand: ["product"] });
    let customerReady = false;
    let subscription = null;
    let invoices = [];

    if (settings.stripeCustomerId) {
      const customer = await stripe.customers.retrieve(settings.stripeCustomerId);
      customerReady = !customer.deleted;
      if (customerReady) {
        const [subscriptionsResult, invoicesResult] = await Promise.all([
          stripe.subscriptions.list({
            customer: settings.stripeCustomerId,
            status: "all",
            limit: 10,
          }),
          stripe.invoices.list({
            customer: settings.stripeCustomerId,
            limit: 10,
          }),
        ]);
        const currentSubscription = subscriptionsResult.data.find((item) =>
          ["active", "trialing", "past_due"].includes(item.status)
        );
        if (currentSubscription) {
          const currentPrice = currentSubscription.items.data[0]?.price || price;
          const product =
            typeof currentPrice.product === "object"
              ? currentPrice.product
              : price.product;
          subscription = {
            planName:
              typeof product === "object" && !product.deleted
                ? product.name
                : "Stripe subscription",
            status: currentSubscription.status,
            formattedPrice: formatPrice(
              currentPrice.unit_amount,
              currentPrice.currency
            ),
            interval: getInterval(currentPrice),
            renewsAt: currentSubscription.current_period_end
              ? currentSubscription.current_period_end * 1000
              : null,
          };
        }
        invoices = invoicesResult.data.map((invoice) => ({
          id: invoice.id,
          createdAt: invoice.created * 1000,
          status: invoice.status || "unknown",
          amount: formatPrice(invoice.amount_paid, invoice.currency),
          pdfUrl: invoice.invoice_pdf,
        }));
      }
    }

    return Response.json(
      { configured: true, customerReady, subscription, invoices },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Stripe billing data load error:", error);
    return Response.json(
      { error: "Unable to load Stripe billing data" },
      { status: 502 }
    );
  }
}

export async function POST(request) {
  const authorization = await getDashboardAdminUser(request);
  if (authorization.response) return authorization.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  if (!body || !["checkout", "portal"].includes(body.action)) {
    return Response.json({ error: "Invalid billing action" }, { status: 400 });
  }

  const stripe = getStripeClient();
  const appUrl = getAppUrl();
  if (!stripe || !appUrl || (body.action === "checkout" && !process.env.STRIPE_PRICE_ID)) {
    return Response.json(
      {
        error:
          "Configure STRIPE_SECRET_KEY, STRIPE_PRICE_ID, and APP_URL in the server environment.",
      },
      { status: 503 }
    );
  }

  try {
    const settings = await getSystemSettings();
    const customerId = settings.stripeCustomerId;
    let customer;

    if (customerId) {
      customer = await stripe.customers.retrieve(customerId);
      if (customer.deleted) customer = null;
    }

    if (body.action === "portal") {
      if (!customer) {
        return Response.json(
          { error: "No Stripe customer is linked to this workspace yet." },
          { status: 409 }
        );
      }
      if (settings.billingEmail && customer.email !== settings.billingEmail) {
        await stripe.customers.update(customer.id, {
          email: settings.billingEmail,
        });
      }
      const session = await stripe.billingPortal.sessions.create({
        customer: customer.id,
        return_url: `${appUrl}/dashboard/settings`,
      });
      return Response.json({ url: session.url });
    }

    const price = await stripe.prices.retrieve(process.env.STRIPE_PRICE_ID);
    if (!price.recurring) {
      return Response.json(
        { error: "STRIPE_PRICE_ID must refer to a recurring subscription price." },
        { status: 400 }
      );
    }

    if (!customer) {
      customer = await stripe.customers.create({
        email: settings.billingEmail || authorization.user.email,
        name: settings.siteName,
        metadata: { workspaceId: "global" },
      });
      await SystemSettings.findOneAndUpdate(
        { _id: "global" },
        { $set: { stripeCustomerId: customer.id } },
        { upsert: true }
      );
    } else if (settings.billingEmail && customer.email !== settings.billingEmail) {
      await stripe.customers.update(customer.id, {
        email: settings.billingEmail,
      });
    }

    const session = await stripe.checkout.sessions.create({
      customer: customer.id,
      mode: "subscription",
      line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
      success_url: `${appUrl}/dashboard/settings`,
      cancel_url: `${appUrl}/dashboard/settings`,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error("Stripe billing action error:", error);
    return Response.json(
      { error: "Unable to open Stripe billing" },
      { status: 502 }
    );
  }
}
