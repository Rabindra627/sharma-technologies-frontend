import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

const _telehealthApiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'https://www.sharmatechnologies.com',
);

class TelehealthConsultancyScreen extends StatefulWidget {
  const TelehealthConsultancyScreen({super.key});

  @override
  State<TelehealthConsultancyScreen> createState() =>
      _TelehealthConsultancyScreenState();
}

class _TelehealthConsultancyScreenState
    extends State<TelehealthConsultancyScreen> {
  final _symptomsController = TextEditingController();
  final _severityController = TextEditingController(text: '0');
  bool _loading = false;
  String? _message;
  Map<String, dynamic>? _triageResult;
  List<dynamic> _doctors = const [];

  @override
  void dispose() {
    _symptomsController.dispose();
    _severityController.dispose();
    super.dispose();
  }

  Uri get _baseUri => Uri.parse(_telehealthApiBaseUrl);

  Future<void> _runTriage() async {
    final symptoms = _symptomsController.text.trim();
    if (symptoms.isEmpty) {
      setState(() => _message = 'Describe your symptoms before continuing.');
      return;
    }

    setState(() {
      _loading = true;
      _message = null;
      _triageResult = null;
    });
    try {
      final response = await http.post(
        _baseUri.resolve('/api/telehealth/triage'),
        headers: const {
          'Content-Type': 'application/json',
          'X-Tenant-Id': 'default',
        },
        body: jsonEncode({
          'symptoms': symptoms
              .split(',')
              .map((value) => value.trim())
              .where((value) => value.isNotEmpty)
              .toList(),
          'freeText': symptoms,
          'severity': int.tryParse(_severityController.text) ?? 0,
        }),
      );
      final payload = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode >= 400) {
        throw Exception(payload['error'] ?? 'Unable to run triage.');
      }
      setState(() {
        _triageResult = payload;
        _doctors = (payload['recommendation']?['doctors'] as List<dynamic>? ??
            const []);
        _message = payload['recommendation']?['emergency'] == true
            ? 'Emergency indicators detected. Contact local emergency services.'
            : 'Triage completed. Review recommended specialists.';
      });
    } catch (error) {
      setState(() => _message = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final data = _triageResult?['data'] as Map<String, dynamic>?;
    final recommendation =
        _triageResult?['recommendation'] as Map<String, dynamic>?;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF123F50), Color(0xFF0F766E)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(20),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'ONLINE CONSULTATION',
                style: TextStyle(
                  color: Color(0xFF99F6E4),
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.4,
                ),
              ),
              SizedBox(height: 8),
              Text(
                'Start a care journey',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                ),
              ),
              SizedBox(height: 6),
              Text(
                'Describe symptoms, receive structured triage, and choose a specialist.',
                style: TextStyle(color: Color(0xFFCCFBF1), height: 1.35),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Card(
          elevation: 0,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '1. Symptom intake',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _symptomsController,
                  minLines: 3,
                  maxLines: 5,
                  decoration: const InputDecoration(
                    labelText: 'Symptoms',
                    hintText: 'Example: cough, fever, chest pain',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _severityController,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Severity (0-10)',
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _loading ? null : _runTriage,
                    child: _loading
                        ? const SizedBox(
                            height: 18,
                            width: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Run care triage'),
                  ),
                ),
              ],
            ),
          ),
        ),
        if (_message != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: data?['urgency'] == 'emergency'
                  ? const Color(0xFFFFE4E6)
                  : const Color(0xFFECFDF5),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Text(_message!, style: const TextStyle(height: 1.35)),
          ),
        ],
        if (data != null) ...[
          const SizedBox(height: 16),
          Text(
            'Triage summary',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: ListTile(
              title: Text('${data['urgency']}'),
              subtitle: Text(
                'Urgency score ${data['urgencyScore']} · '
                'Specialty ${recommendation?['specialty'] ?? 'General Medicine'}',
              ),
            ),
          ),
        ],
        if (_doctors.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(
            'Recommended specialists',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          for (final doctor in _doctors)
            Card(
              elevation: 0,
              margin: const EdgeInsets.only(bottom: 8),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
              child: ListTile(
                leading: CircleAvatar(
                  child: Text(
                    '${doctor['name']}'.isNotEmpty
                        ? '${doctor['name']}'.substring(0, 1)
                        : '?',
                  ),
                ),
                title: Text('${doctor['name']}'),
                subtitle: Text('${doctor['specialty']}'),
                trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 16),
              ),
            ),
        ],
        const SizedBox(height: 16),
        Card(
          color: const Color(0xFFF8FAFC),
          elevation: 0,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: const Padding(
            padding: EdgeInsets.all(16),
            child: Text(
              'Consultation rooms and prescription signing require a configured LiveKit/Agora and deterministic drug-safety provider.',
              style: TextStyle(color: Color(0xFF475569), height: 1.4),
            ),
          ),
        ),
      ],
    );
  }
}
