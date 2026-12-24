import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'api_config.dart';
import 'registration_screen.dart';

void main() => runApp(const SharmaTelehealthApp());

class SharmaTelehealthApp extends StatelessWidget {
  const SharmaTelehealthApp({super.key});

  @override
  Widget build(BuildContext context) {
    final scheme = ColorScheme.fromSeed(
      seedColor: const Color(0xFF087F5B),
      brightness: Brightness.light,
      surface: const Color(0xFFF5F8F7),
    );
    return MaterialApp(
      title: 'Sharma Telehealth',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: scheme,
        scaffoldBackgroundColor: const Color(0xFFF5F8F7),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: BorderSide.none,
          ),
        ),
        cardTheme: const CardThemeData(
          color: Colors.white,
          elevation: 0,
          margin: EdgeInsets.zero,
        ),
      ),
      home: const EntryScreen(),
    );
  }
}

class EntryScreen extends StatefulWidget {
  const EntryScreen({super.key});

  @override
  State<EntryScreen> createState() => _EntryScreenState();
}

class _EntryScreenState extends State<EntryScreen> {
  String role = 'patient';
  final tenant = TextEditingController(text: 'default');
  final accessId = TextEditingController();
  String entryMessage = '';

  @override
  void dispose() {
    tenant.dispose();
    accessId.dispose();
    super.dispose();
  }

  Future<void> enterPortal() async {
    if (accessId.text.trim().isEmpty) {
      setState(() => entryMessage = 'Enter your $role access ID.');
      return;
    }
    final tenantId = tenant.text.trim().isEmpty ? 'default' : tenant.text.trim();
    try {
      final response = await http.get(
        Uri.parse(apiBaseUrl).resolve('/api/telehealth/registration/$role?accessId=${Uri.encodeQueryComponent(accessId.text.trim())}'),
        headers: {'X-Tenant-Id': tenantId},
      );
      final payload = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode >= 400) throw Exception(payload['error'] ?? 'Access ID not found');
      if (!mounted) return;
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => Portal(role: role, tenant: tenantId, accessId: accessId.text.trim().toUpperCase())));
    } catch (error) {
      setState(() => entryMessage = error.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFE8F7F2), Color(0xFFF5F8F7)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  Container(
                    width: 96,
                    height: 96,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: const LinearGradient(
                        colors: [Color(0xFF087F5B), Color(0xFF12A57A)],
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF087F5B).withValues(alpha: .25),
                          blurRadius: 28,
                          offset: const Offset(0, 12),
                        ),
                      ],
                    ),
                    child: const Icon(Icons.favorite_rounded, color: Colors.white, size: 48),
                  ),
                  const SizedBox(height: 22),
                  Text('Care, wherever you are',
                      style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                            fontWeight: FontWeight.w900,
                            letterSpacing: -.8,
                          )),
                  const SizedBox(height: 8),
                  const Text('Secure consultations for patients and clinicians',
                      textAlign: TextAlign.center, style: TextStyle(color: Color(0xFF64748B))),
                  const SizedBox(height: 32),
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(22),
                      boxShadow: const [BoxShadow(color: Color(0x120F172A), blurRadius: 24)],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        SegmentedButton<String>(
                          segments: const [
                            ButtonSegment(value: 'patient', label: Text('Patient'), icon: Icon(Icons.person_rounded)),
                            ButtonSegment(value: 'doctor', label: Text('Doctor'), icon: Icon(Icons.medical_services_rounded)),
                          ],
                          selected: {role},
                          onSelectionChanged: (values) => setState(() => role = values.first),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: tenant,
                          decoration: const InputDecoration(
                            labelText: 'Clinic / tenant',
                            prefixIcon: Icon(Icons.apartment_rounded),
                          ),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: accessId,
                          textCapitalization: TextCapitalization.characters,
                          decoration: const InputDecoration(
                            labelText: 'Patient / Doctor access ID',
                            prefixIcon: Icon(Icons.badge_outlined),
                          ),
                        ),
                        const SizedBox(height: 14),
                        FilledButton(
                          onPressed: enterPortal,
                          style: FilledButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 17),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                          ),
                          child: Text('Enter ${role == 'patient' ? 'patient' : 'doctor'} portal'),
                        ),
                        const SizedBox(height: 8),
                        OutlinedButton(
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => RegistrationScreen(initialRole: role, tenant: tenant.text.trim().isEmpty ? 'default' : tenant.text.trim())),
                          ),
                          child: const Text('Register for an access ID'),
                        ),
                        if (entryMessage.isNotEmpty)
                          Padding(padding: const EdgeInsets.only(top: 10), child: Text(entryMessage, style: const TextStyle(color: Color(0xFFDC2626), fontSize: 12))),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  const Text('Emergency? Contact local emergency services immediately.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Color(0xFFDC2626), fontSize: 12)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class Portal extends StatefulWidget {
  const Portal({required this.role, required this.tenant, required this.accessId, super.key});
  final String role;
  final String tenant;
  final String accessId;

  @override
  State<Portal> createState() => _PortalState();
}

class _PortalState extends State<Portal> {
  int index = 0;

  @override
  Widget build(BuildContext context) {
    final patientLabels = ['Home', 'Intake', 'Specialists', 'Visits', 'Messages'];
    final doctorLabels = ['Queue', 'Consultations', 'Prescriptions', 'Messages', 'Profile'];
    final labels = widget.role == 'patient' ? patientLabels : doctorLabels;
    final pages = widget.role == 'patient'
        ? [
            PatientHome(tenant: widget.tenant),
            PatientIntake(tenant: widget.tenant),
            Specialists(tenant: widget.tenant, accessId: widget.accessId),
            Visits(role: widget.role, tenant: widget.tenant),
            Messages(role: widget.role, tenant: widget.tenant),
          ]
        : [
            DoctorQueue(tenant: widget.tenant),
            Visits(role: widget.role, tenant: widget.tenant),
            DoctorPrescriptions(tenant: widget.tenant),
            Messages(role: widget.role, tenant: widget.tenant),
            DoctorProfile(tenant: widget.tenant, accessId: widget.accessId),
          ];

    return Scaffold(
      appBar: AppBar(
        surfaceTintColor: Colors.transparent,
        backgroundColor: const Color(0xFFF5F8F7),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(labels[index], style: const TextStyle(fontWeight: FontWeight.w900)),
            Text(widget.tenant, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
          ],
        ),
        actions: [
          IconButton(onPressed: () {}, icon: const Icon(Icons.notifications_none_rounded)),
          IconButton(
            tooltip: 'Sign out',
            onPressed: () => Navigator.of(context).popUntil((route) => route.isFirst),
            icon: const Icon(Icons.logout_rounded),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: IndexedStack(index: index, children: pages),
      bottomNavigationBar: NavigationBar(
        height: 72,
        selectedIndex: index,
        onDestinationSelected: (value) => setState(() => index = value),
        destinations: [
          for (var i = 0; i < labels.length; i++)
            NavigationDestination(
              icon: Icon(_navIcons(widget.role)[i]),
              selectedIcon: Icon(_navIcons(widget.role)[i], color: const Color(0xFF087F5B)),
              label: labels[i],
            ),
        ],
      ),
    );
  }

  List<IconData> _navIcons(String role) => role == 'patient'
      ? const [Icons.home_outlined, Icons.health_and_safety_outlined, Icons.person_search_outlined, Icons.calendar_month_outlined, Icons.chat_bubble_outline]
      : const [Icons.queue_outlined, Icons.video_camera_front_outlined, Icons.receipt_long_outlined, Icons.chat_bubble_outline, Icons.account_circle_outlined];
}

class Api {
  static Uri endpoint(String path) => Uri.parse(apiBaseUrl).resolve(path);

  static Future<Map<String, dynamic>> get(String path, String tenant) async {
    final response = await http.get(endpoint(path), headers: {'X-Tenant-Id': tenant});
    final payload = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400) throw Exception(payload['error'] ?? 'Request failed');
    return payload;
  }

  static Future<Map<String, dynamic>> post(String path, String tenant, Map<String, dynamic> body) async {
    final response = await http.post(endpoint(path),
        headers: {'Content-Type': 'application/json', 'X-Tenant-Id': tenant}, body: jsonEncode(body));
    final payload = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400) throw Exception(payload['error'] ?? 'Request failed');
    return payload;
  }
}

class PatientHome extends StatelessWidget {
  const PatientHome({required this.tenant, super.key});
  final String tenant;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 8, 18, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(26),
            gradient: const LinearGradient(colors: [Color(0xFF123F50), Color(0xFF087F5B)]),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('TODAY’S CARE', style: TextStyle(color: Color(0xFF99F6E4), fontWeight: FontWeight.w800, letterSpacing: 1.4)),
              SizedBox(height: 10),
              Text('Your health, in good hands', style: TextStyle(color: Colors.white, fontSize: 25, fontWeight: FontWeight.w900)),
              SizedBox(height: 8),
              Text('Check symptoms, find a specialist, and manage visits.', style: TextStyle(color: Color(0xFFDCF4EE), height: 1.35)),
            ],
          ),
        ),
        const SizedBox(height: 18),
        Text('Quick care', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w900)),
        const SizedBox(height: 10),
        const Row(children: [
          Expanded(child: _QuickCard(icon: Icons.health_and_safety_rounded, title: 'Start triage', color: Color(0xFF087F5B))),
          SizedBox(width: 10),
          Expanded(child: _QuickCard(icon: Icons.video_camera_front_rounded, title: 'Consultation', color: Color(0xFF3159D9))),
        ]),
        const SizedBox(height: 18),
        const _SectionHeader(title: 'Health overview'),
        const SizedBox(height: 10),
        const Card(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(20))),
          child: ListTile(
            leading: CircleAvatar(backgroundColor: Color(0xFFE8F7F2), child: Icon(Icons.monitor_heart_rounded, color: Color(0xFF087F5B))),
            title: Text('No active alerts'),
            subtitle: Text('Keep your profile and medications up to date'),
          ),
        ),
      ],
    );
  }
}

class _QuickCard extends StatelessWidget {
  const _QuickCard({required this.icon, required this.title, required this.color});
  final IconData icon;
  final String title;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CircleAvatar(backgroundColor: color.withValues(alpha: .12), foregroundColor: color, child: Icon(icon)),
            const SizedBox(height: 12),
            Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
          ],
        ),
      );
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({required this.title});
  final String title;
  @override
  Widget build(BuildContext context) => Text(title, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w900));
}

class PatientIntake extends StatefulWidget {
  const PatientIntake({required this.tenant, super.key});
  final String tenant;
  @override
  State<PatientIntake> createState() => _PatientIntakeState();
}

class _PatientIntakeState extends State<PatientIntake> {
  final symptoms = TextEditingController();
  final severity = TextEditingController(text: '0');
  bool loading = false;
  Map<String, dynamic>? result;
  String error = '';

  @override
  void dispose() {
    symptoms.dispose();
    severity.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (symptoms.text.trim().isEmpty) {
      setState(() => error = 'Please describe your symptoms.');
      return;
    }
    setState(() { loading = true; error = ''; result = null; });
    try {
      final payload = await Api.post('/api/telehealth/triage', widget.tenant, {
        'symptoms': symptoms.text.split(',').map((v) => v.trim()).where((v) => v.isNotEmpty).toList(),
        'freeText': symptoms.text,
        'severity': int.tryParse(severity.text) ?? 0,
      });
      setState(() => result = payload);
    } catch (e) {
      setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final triage = result?['data'] as Map<String, dynamic>?;
    final rec = result?['recommendation'] as Map<String, dynamic>?;
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Text('Tell us how you feel', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
        const SizedBox(height: 6),
        const Text('This structured intake supports specialist matching. It is not a diagnosis.', style: TextStyle(color: Color(0xFF64748B))),
        const SizedBox(height: 18),
        TextField(controller: symptoms, minLines: 4, maxLines: 6, decoration: const InputDecoration(labelText: 'Symptoms', hintText: 'Cough, fever, chest pain')),
        const SizedBox(height: 12),
        TextField(controller: severity, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Severity 0–10')),
        const SizedBox(height: 14),
        FilledButton(onPressed: loading ? null : submit, style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)), child: loading ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Run secure triage')),
        if (error.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 14), child: Text(error, style: const TextStyle(color: Color(0xFFDC2626)))),
        if (triage != null) ...[
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${triage['urgency']}'.toUpperCase(), style: TextStyle(fontWeight: FontWeight.w900, color: triage['urgency'] == 'emergency' ? const Color(0xFFDC2626) : const Color(0xFF087F5B))),
              const SizedBox(height: 8),
              Text('Urgency score ${triage['urgencyScore']}'),
              Text('Recommended: ${rec?['specialty'] ?? 'General Medicine'}'),
            ]),
          ),
        ],
      ],
    );
  }
}

class Specialists extends StatefulWidget {
  const Specialists({required this.tenant, required this.accessId, super.key});
  final String tenant;
  final String accessId;
  @override
  State<Specialists> createState() => _SpecialistsState();
}

class _SpecialistsState extends State<Specialists> {
  List<dynamic> departments = [];
  List<dynamic> doctors = [];
  String? selectedDepartment;
  bool loading = true;
  String message = '';

  @override
  void initState() {
    super.initState();
    loadDepartments();
  }

  Future<void> loadDepartments() async {
    try {
      final payload = await Api.get('/api/telehealth/departments', widget.tenant);
      departments = payload['departments'] as List<dynamic>? ?? [];
      selectedDepartment = departments.isEmpty ? null : '${departments.first}';
      await loadDoctors();
    } catch (error) {
      setState(() { message = '$error'; loading = false; });
    }
  }

  Future<void> loadDoctors() async {
    setState(() => loading = true);
    try {
      final path = selectedDepartment == null
          ? '/api/telehealth/departments'
          : '/api/telehealth/departments?department=${Uri.encodeQueryComponent(selectedDepartment!)}';
      final payload = await Api.get(path, widget.tenant);
      setState(() => doctors = payload['data'] as List<dynamic>);
    } catch (error) {
      setState(() => message = '$error');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> book(Map<String, dynamic> doctor) async {
    final slots = doctor['availableSlots'] as List<dynamic>? ?? [];
    if (slots.isEmpty) {
      setState(() => message = 'No slots are published by ${doctor['name']}.');
      return;
    }
    final slot = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (_) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.all(18),
          children: [
            const Text('Choose an available slot', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
            const SizedBox(height: 12),
            for (final value in slots)
              ListTile(
                leading: const Icon(Icons.schedule_rounded),
                title: Text('$value'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => Navigator.pop(context, '$value'),
              ),
          ],
        ),
      ),
    );
    if (slot == null) return;
    try {
      await http.post(
        Uri.parse(apiBaseUrl).resolve('/api/telehealth/bookings'),
        headers: {'Content-Type': 'application/json', 'X-Tenant-Id': widget.tenant},
        body: jsonEncode({
          'patientAccessId': widget.accessId,
          'doctorId': doctor['_id'],
          'scheduledAt': slot,
        }),
      );
      setState(() => message = 'Appointment booked with ${doctor['name']}.');
    } catch (error) {
      setState(() => message = '$error');
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Text('Find by department', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
        const SizedBox(height: 14),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(children: [
            for (final department in departments)
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text('$department'),
                  selected: selectedDepartment == '$department',
                  onSelected: (_) {
                    setState(() => selectedDepartment = '$department');
                    loadDoctors();
                  },
                ),
              ),
          ]),
        ),
        if (message.isNotEmpty)
          Padding(padding: const EdgeInsets.only(top: 12), child: Card(child: Padding(padding: const EdgeInsets.all(12), child: Text(message)))),
        const SizedBox(height: 12),
        if (loading)
          const Center(child: Padding(padding: EdgeInsets.all(30), child: CircularProgressIndicator()))
        else if (doctors.isEmpty)
          const Card(child: Padding(padding: EdgeInsets.all(18), child: Text('No specialists are available in this department.')))
        else
          for (final doctor in doctors)
            Card(
              margin: const EdgeInsets.only(bottom: 12),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: ListTile(
                contentPadding: const EdgeInsets.all(14),
                leading: const CircleAvatar(radius: 28, child: Icon(Icons.person_rounded)),
                title: Text('${doctor['name']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                subtitle: Text('${doctor['specialty']} · ${doctor['clinicName'] ?? ''}\n${doctor['department']}'),
                isThreeLine: true,
                trailing: FilledButton.tonal(onPressed: () => book(doctor as Map<String, dynamic>), child: const Text('Book')),
              ),
            ),
      ],
    );
  }
}

class Visits extends StatefulWidget {
  const Visits({required this.role, required this.tenant, super.key});
  final String role;
  final String tenant;
  @override
  State<Visits> createState() => _VisitsState();
}

class _VisitsState extends State<Visits> {
  late Future<Map<String, dynamic>> future;
  @override
  void initState() { super.initState(); future = Api.get('/api/telehealth/consultations', widget.tenant); }
  @override
  Widget build(BuildContext context) => FutureBuilder<Map<String, dynamic>>(
    future: future,
    builder: (context, snapshot) {
      if (snapshot.hasError) return Center(child: Text('${snapshot.error}'));
      if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
      final visits = snapshot.data!['data'] as List<dynamic>;
      return ListView(padding: const EdgeInsets.all(18), children: [
        Text(widget.role == 'patient' ? 'Your visits' : 'Consultations', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
        const SizedBox(height: 14),
        if (visits.isEmpty) const Card(child: Padding(padding: EdgeInsets.all(18), child: Text('No consultations scheduled.')))
        else for (final visit in visits) Card(
          margin: const EdgeInsets.only(bottom: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: ListTile(leading: const CircleAvatar(child: Icon(Icons.video_camera_front_rounded)), title: Text('${visit['status']}'), subtitle: Text('${visit['scheduledAt']}'), trailing: const Icon(Icons.chevron_right_rounded)),
        ),
      ]);
    },
  );
}

class Messages extends StatefulWidget {
  const Messages({required this.role, required this.tenant, super.key});
  final String role;
  final String tenant;
  @override
  State<Messages> createState() => _MessagesState();
}

class _MessagesState extends State<Messages> {
  final controller = TextEditingController();
  List<dynamic> messages = [];
  bool loading = true;

  @override
  void initState() { super.initState(); load(); }

  Future<void> load() async {
    try {
      final payload = await Api.get('/api/telehealth/messages', widget.tenant);
      setState(() => messages = payload['data'] as List<dynamic>);
    } catch (_) {}
    if (mounted) setState(() => loading = false);
  }

  Future<void> send() async {
    if (controller.text.trim().isEmpty) return;
    try {
      await Api.post('/api/telehealth/messages', widget.tenant, {'senderRole': widget.role, 'body': controller.text.trim()});
      controller.clear();
      await load();
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) => Column(children: [
    Expanded(child: loading ? const Center(child: CircularProgressIndicator()) : messages.isEmpty ? const Center(child: Text('No messages yet')) : ListView.builder(
      padding: const EdgeInsets.all(18),
      itemCount: messages.length,
      itemBuilder: (_, i) => Align(alignment: messages[i]['senderRole'] == widget.role ? Alignment.centerRight : Alignment.centerLeft, child: Container(
        margin: const EdgeInsets.only(bottom: 8), padding: const EdgeInsets.all(12),
        constraints: const BoxConstraints(maxWidth: 280),
        decoration: BoxDecoration(color: messages[i]['senderRole'] == widget.role ? const Color(0xFF087F5B) : Colors.white, borderRadius: BorderRadius.circular(16)),
        child: Text('${messages[i]['body']}', style: TextStyle(color: messages[i]['senderRole'] == widget.role ? Colors.white : const Color(0xFF0F172A))),
      )),
    )),
    Padding(padding: const EdgeInsets.fromLTRB(14, 8, 14, 14), child: Row(children: [
      Expanded(child: TextField(controller: controller, decoration: const InputDecoration(hintText: 'Write a message'))),
      const SizedBox(width: 8),
      IconButton.filled(onPressed: send, icon: const Icon(Icons.send_rounded)),
    ])),
  ]);
}

class DoctorQueue extends StatefulWidget {
  const DoctorQueue({required this.tenant, super.key});
  final String tenant;
  @override
  State<DoctorQueue> createState() => _DoctorQueueState();
}

class _DoctorQueueState extends State<DoctorQueue> {
  late Future<Map<String, dynamic>> future;
  @override
  void initState() { super.initState(); future = Api.get('/api/telehealth/consultations', widget.tenant); }
  @override
  Widget build(BuildContext context) => FutureBuilder<Map<String, dynamic>>(
    future: future,
    builder: (context, snapshot) {
      if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
      final queue = snapshot.data!['data'] as List<dynamic>;
      return ListView(padding: const EdgeInsets.all(18), children: [
        Text('Today’s queue', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
        const SizedBox(height: 14),
        if (queue.isEmpty) const Card(child: Padding(padding: EdgeInsets.all(18), child: Text('No patients in the queue.')))
        else for (final item in queue) Card(margin: const EdgeInsets.only(bottom: 10), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)), child: ListTile(title: Text('Consultation ${item['status']}'), subtitle: Text('${item['scheduledAt']}'), trailing: FilledButton.tonal(onPressed: () {}, child: const Text('Open')))),
      ]);
    },
  );
}

class DoctorPrescriptions extends StatelessWidget {
  const DoctorPrescriptions({required this.tenant, super.key});
  final String tenant;
  @override
  Widget build(BuildContext context) => ListView(padding: const EdgeInsets.all(18), children: [
    Text('Prescription safety', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900)),
    const SizedBox(height: 14),
    const Card(child: Padding(padding: EdgeInsets.all(18), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Icon(Icons.verified_user_rounded, color: Color(0xFF087F5B), size: 38),
      SizedBox(height: 12),
      Text('Human-in-the-loop prescribing', style: TextStyle(fontWeight: FontWeight.w900)),
      SizedBox(height: 6),
      Text('Drafts require deterministic safety validation and a verified clinician signature.'),
    ]))),
  ]);
}

class DoctorProfile extends StatefulWidget {
  const DoctorProfile({required this.tenant, required this.accessId, super.key});
  final String tenant;
  final String accessId;

  @override
  State<DoctorProfile> createState() => _DoctorProfileState();
}

class _DoctorProfileState extends State<DoctorProfile> {
  final name = TextEditingController();
  final specialty = TextEditingController();
  final department = TextEditingController();
  final clinic = TextEditingController();
  final bio = TextEditingController();
  bool loading = true;
  String notice = '';

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final payload = await Api.get('/api/telehealth/registration/doctor?accessId=${Uri.encodeQueryComponent(widget.accessId)}', widget.tenant);
      final data = payload['data'] as Map<String, dynamic>;
      name.text = '${data['name'] ?? ''}';
      specialty.text = '${data['specialty'] ?? ''}';
      department.text = '${data['department'] ?? ''}';
      clinic.text = '${data['clinicName'] ?? ''}';
      bio.text = '${data['bio'] ?? ''}';
    } catch (error) {
      notice = '$error';
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> save() async {
    setState(() { loading = true; notice = ''; });
    try {
      final response = await http.patch(
        Api.endpoint('/api/telehealth/profile/doctor'),
        headers: {'Content-Type': 'application/json', 'X-Tenant-Id': widget.tenant},
        body: jsonEncode({
          'accessId': widget.accessId,
          'name': name.text.trim(),
          'specialty': specialty.text.trim(),
          'department': department.text.trim(),
          'clinicName': clinic.text.trim(),
          'bio': bio.text.trim(),
        }),
      );
      final payload = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode >= 400) throw Exception(payload['error'] ?? 'Save failed');
      setState(() => notice = 'Profile updated successfully.');
    } catch (error) {
      setState(() => notice = '$error');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(gradient: const LinearGradient(colors: [Color(0xFF102A43), Color(0xFF087F5B)]), borderRadius: BorderRadius.circular(22)),
          child: Row(children: [
            CircleAvatar(radius: 30, backgroundColor: Colors.white, child: Text(name.text.isEmpty ? 'D' : name.text[0], style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF087F5B), fontSize: 24))),
            const SizedBox(width: 14),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(name.text, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 18)), Text(widget.accessId, style: const TextStyle(color: Color(0xFF99F6E4), fontSize: 12))]))
          ]),
        ),
        const SizedBox(height: 18),
        TextField(controller: name, decoration: const InputDecoration(labelText: 'Full name')),
        const SizedBox(height: 12),
        TextField(controller: specialty, decoration: const InputDecoration(labelText: 'Specialization')),
        const SizedBox(height: 12),
        TextField(controller: department, decoration: const InputDecoration(labelText: 'Department')),
        const SizedBox(height: 12),
        TextField(controller: clinic, decoration: const InputDecoration(labelText: 'Clinic')),
        const SizedBox(height: 12),
        TextField(controller: bio, minLines: 4, maxLines: 7, decoration: const InputDecoration(labelText: 'Professional bio')),
        const SizedBox(height: 16),
        FilledButton(onPressed: save, style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)), child: const Text('Save profile')),
        if (notice.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(notice)),
      ],
    );
  }
}
