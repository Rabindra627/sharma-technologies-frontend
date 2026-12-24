import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

const _apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3000',
);

class RegistrationScreen extends StatefulWidget {
  const RegistrationScreen({required this.initialRole, required this.tenant, super.key});

  final String initialRole;
  final String tenant;

  @override
  State<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends State<RegistrationScreen> {
  late String role;
  final name = TextEditingController();
  final phone = TextEditingController();
  final specialty = TextEditingController();
  final department = TextEditingController();
  final clinic = TextEditingController();
  final license = TextEditingController();
  bool loading = false;
  String message = '';

  @override
  void initState() {
    super.initState();
    role = widget.initialRole;
  }

  @override
  void dispose() {
    name.dispose();
    phone.dispose();
    specialty.dispose();
    department.dispose();
    clinic.dispose();
    license.dispose();
    super.dispose();
  }

  Future<void> register() async {
    if (name.text.trim().isEmpty ||
        (role == 'doctor' &&
            (specialty.text.trim().isEmpty ||
                department.text.trim().isEmpty ||
                license.text.trim().isEmpty))) {
      setState(() => message = 'Please complete all required fields.');
      return;
    }
    setState(() {
      loading = true;
      message = '';
    });
    final body = role == 'patient'
        ? {'name': name.text.trim(), 'phone': phone.text.trim()}
        : {
            'name': name.text.trim(),
            'phone': phone.text.trim(),
            'specialty': specialty.text.trim(),
            'department': department.text.trim(),
            'clinicName': clinic.text.trim(),
            'licenseId': license.text.trim(),
            'availableSlots': <String>[
              DateTime.now().add(const Duration(days: 1)).toIso8601String(),
            ],
          };
    try {
      final response = await http.post(
        Uri.parse(_apiBaseUrl).resolve('/api/telehealth/registration/$role'),
        headers: {'Content-Type': 'application/json', 'X-Tenant-Id': widget.tenant},
        body: jsonEncode(body),
      );
      final payload = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode >= 400) throw Exception(payload['error'] ?? 'Registration failed');
      setState(() => message = 'Registered successfully. Your access ID is ${payload['accessId']}');
    } catch (error) {
      setState(() => message = error.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Create account')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF123F50), Color(0xFF087F5B)]),
              borderRadius: BorderRadius.circular(22),
            ),
            child: Text(
              role == 'patient' ? 'Patient registration' : 'Doctor registration',
              style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900),
            ),
          ),
          const SizedBox(height: 18),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'patient', label: Text('Patient'), icon: Icon(Icons.person_rounded)),
              ButtonSegment(value: 'doctor', label: Text('Doctor'), icon: Icon(Icons.medical_services_rounded)),
            ],
            selected: {role},
            onSelectionChanged: (values) => setState(() => role = values.first),
          ),
          const SizedBox(height: 16),
          TextField(controller: name, decoration: const InputDecoration(labelText: 'Full name')),
          const SizedBox(height: 12),
          TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone')),
          if (role == 'doctor') ...[
            const SizedBox(height: 12),
            TextField(controller: specialty, decoration: const InputDecoration(labelText: 'Specialization')),
            const SizedBox(height: 12),
            TextField(controller: department, decoration: const InputDecoration(labelText: 'Department')),
            const SizedBox(height: 12),
            TextField(controller: clinic, decoration: const InputDecoration(labelText: 'Clinic name')),
            const SizedBox(height: 12),
            TextField(controller: license, decoration: const InputDecoration(labelText: 'License ID')),
          ],
          const SizedBox(height: 18),
          FilledButton(
            onPressed: loading ? null : register,
            style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
            child: loading ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Register & generate access ID'),
          ),
          if (message.isNotEmpty) ...[
            const SizedBox(height: 14),
            Card(child: Padding(padding: const EdgeInsets.all(14), child: Text(message))),
          ],
        ],
      ),
    );
  }
}
