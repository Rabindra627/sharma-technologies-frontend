
import 'package:flutter_test/flutter_test.dart';
import 'package:sharma_employee_app/main.dart';

void main() {
  testWidgets('shows setup guidance when app configuration fails', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      const StartupErrorApp(message: 'Missing API URL'),
    );

    expect(find.text('App configuration required'), findsOneWidget);
    expect(find.text('Missing API URL'), findsOneWidget);
  });
}
