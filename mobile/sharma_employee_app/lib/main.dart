import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'api_client.dart';
import 'employee_session.dart';
import 'app_title.dart';
import 'screens/employee_home_screen.dart';
import 'screens/login_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    final session = EmployeeSession(EmployeeApiClient());
    runApp(SharmaEmployeeApp(session: session));
  } on StateError catch (error) {
    runApp(StartupErrorApp(message: error.message));
  }
}

class SharmaEmployeeApp extends StatefulWidget {
  const SharmaEmployeeApp({required this.session, super.key});

  final EmployeeSession session;

  @override
  State<SharmaEmployeeApp> createState() => _SharmaEmployeeAppState();
}

class _SharmaEmployeeAppState extends State<SharmaEmployeeApp> {
  @override
  void initState() {
    super.initState();
    setSharmaPageTitle('Employee Portal');
    unawaited(widget.session.initialize());
  }

  @override
  void dispose() {
    widget.session.api.close();
    widget.session.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Sharma Technologies | Employee Portal',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF3159D9),
          surface: const Color(0xFFF7F8FC),
        ),
        scaffoldBackgroundColor: const Color(0xFFF7F8FC),
        useMaterial3: true,
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: Color(0xFFE2E6EF)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: Color(0xFFE2E6EF)),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: Color(0xFF3159D9), width: 1.5),
          ),
        ),
      ),
      home: AnimatedBuilder(
        animation: widget.session,
        builder: (context, _) {
          if (widget.session.isInitializing) {
            return const _StartupScreen();
          }
          if (widget.session.isAuthenticated) {
            return EmployeeHomeScreen(session: widget.session);
          }
          return LoginScreen(session: widget.session);
        },
      ),
    );
  }
}

class StartupErrorApp extends StatelessWidget {
  const StartupErrorApp({required this.message, super.key});

  final String message;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(28),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.cloud_off_outlined, size: 44),
                  const SizedBox(height: 16),
                  const Text(
                    'App configuration required',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 8),
                  Text(message, textAlign: TextAlign.center),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _StartupScreen extends StatelessWidget {
  const _StartupScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: CircularProgressIndicator(),
      ),
    );
  }
}
