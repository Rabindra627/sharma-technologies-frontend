import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../app_title.dart';

class AttendanceScannerScreen extends StatefulWidget {
  const AttendanceScannerScreen({super.key});

  @override
  State<AttendanceScannerScreen> createState() =>
      _AttendanceScannerScreenState();
}

class _AttendanceScannerScreenState extends State<AttendanceScannerScreen> {
  bool _hasScanned = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    setSharmaPageTitle('Attendance Scanner');
  }

  @override
  void dispose() {
    setSharmaPageTitle('Overview');
    super.dispose();
  }

  void _onDetect(BarcodeCapture capture) {
    if (_hasScanned) return;
    String? value;
    for (final barcode in capture.barcodes) {
      if (barcode.rawValue?.isNotEmpty == true) {
        value = barcode.rawValue;
        break;
      }
    }
    if (value == null || value.isEmpty) return;

    try {
      final token = _extractToken(value);
      _hasScanned = true;
      Navigator.of(context).pop(token);
    } on FormatException catch (error) {
      setState(() => _error = error.message);
    }
  }

  String _extractToken(String value) {
    final scannedUri = Uri.tryParse(value);
    final token = scannedUri != null && scannedUri.hasScheme
        ? scannedUri.path == '/attendance/check-in'
            ? scannedUri.queryParameters['token'] ?? ''
            : ''
        : value.trim();
    if (token.isEmpty || token.length > 512) {
      throw const FormatException(
        'This is not a Sharma Technologies attendance QR code.',
      );
    }
    return token;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF101522),
      appBar: AppBar(
        backgroundColor: const Color(0xFF101522),
        foregroundColor: Colors.white,
        title: const Text('Scan attendance QR'),
      ),
      body: SafeArea(
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(24, 18, 24, 20),
              child: Text(
                'Point the camera at the company attendance QR code.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white70, fontSize: 15),
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(22),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      MobileScanner(onDetect: _onDetect),
                      IgnorePointer(
                        child: Center(
                          child: Container(
                            width: 245,
                            height: 245,
                            decoration: BoxDecoration(
                              border: Border.all(
                                color: const Color(0xFF8DAAFF),
                                width: 3,
                              ),
                              borderRadius: BorderRadius.circular(24),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 14),
                child: Text(
                  _error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Color(0xFFFFA3A3),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            const Padding(
              padding: EdgeInsets.fromLTRB(24, 0, 24, 24),
              child: Text(
                'Your camera is used only to read the QR code. Attendance is verified by the company server.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white60, fontSize: 12, height: 1.4),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
