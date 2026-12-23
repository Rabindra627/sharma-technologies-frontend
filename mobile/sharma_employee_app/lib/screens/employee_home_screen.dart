import 'package:material_ui/material_ui.dart';
import 'package:geolocator/geolocator.dart';
import 'package:intl/intl.dart';

import '../api_client.dart';
import '../employee_session.dart';
import '../models.dart';
import '../app_title.dart';
import 'attendance_scanner_screen.dart';
import 'employee_services_screen.dart';
import 'telehealth_consultancy_screen.dart';

class EmployeeHomeScreen extends StatefulWidget {
  const EmployeeHomeScreen({required this.session, super.key});

  final EmployeeSession session;

  @override
  State<EmployeeHomeScreen> createState() => _EmployeeHomeScreenState();
}

class _EmployeeHomeScreenState extends State<EmployeeHomeScreen> {
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    setSharmaPageTitle('Overview');
  }

  Future<void> _scanAttendance() async {
    final token = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const AttendanceScannerScreen()),
    );
    if (!mounted) return;
    const titles = ['Overview', 'Attendance', 'Consultation', 'Self service', 'Profile'];
    setSharmaPageTitle(titles[_selectedIndex]);
    if (token == null) return;

    final locationRequired =
        widget.session.profile?.attendanceLocationRequired == true;
    final location = locationRequired ? await _captureLocation() : null;
    if (!mounted) return;
    if (locationRequired && location == null) {
      _showMessage(
        'Location is unavailable. Company policy may require it for attendance.',
        isError: true,
      );
    }

    try {
      final receipt = await widget.session.recordAttendance(
        token: token,
        location: location,
      );
      if (!mounted) return;
      _showMessage(
        receipt.time.isEmpty
            ? receipt.message
            : '${receipt.message} Recorded at ${receipt.time}.',
      );
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    } catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
    }
  }

  Future<Map<String, double>?> _captureLocation() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) return null;

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return null;
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );
      return {
        'latitude': position.latitude,
        'longitude': position.longitude,
        'accuracyMeters': position.accuracy,
      };
    } on Exception {
      return null;
    }
  }

  void _showMessage(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor:
              isError ? const Color(0xFF9D2525) : const Color(0xFF183D32),
        ),
      );
  }

  Future<void> _signOut() async {
    final shouldSignOut = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Sign out?'),
        content: const Text('Your saved session will be removed from this device.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Sign out'),
          ),
        ],
      ),
    );
    if (shouldSignOut != true) return;
    try {
      await widget.session.signOut();
    } catch (error) {
      if (mounted) {
        _showMessage(
          'The local session was removed, but the server could not be reached: $error',
          isError: true,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    const titles = ['Overview', 'Attendance', 'Consultation', 'Self service', 'Profile'];
    final pages = [
      OverviewTab(session: session, onScan: _scanAttendance),
      AttendanceTab(session: session, onScan: _scanAttendance),
      const TelehealthConsultancyScreen(),
      EmployeeServicesScreen(session: session),
      ProfileTab(session: session),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(
          titles[_selectedIndex],
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: session.isLoading ? null : session.refresh,
            icon: session.isLoading
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: 'Sign out',
            onPressed: _signOut,
            icon: const Icon(Icons.logout),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        child: IndexedStack(
          index: _selectedIndex,
          children: pages,
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) {
          setState(() => _selectedIndex = index);
          setSharmaPageTitle(titles[index]);
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            selectedIcon: Icon(Icons.grid_view_rounded),
            label: 'Overview',
          ),
          NavigationDestination(
            icon: Icon(Icons.event_note_outlined),
            selectedIcon: Icon(Icons.event_available_rounded),
            label: 'Attendance',
          ),
          NavigationDestination(
            icon: Icon(Icons.medical_services_outlined),
            selectedIcon: Icon(Icons.medical_services_rounded),
            label: 'Consultation',
          ),
          NavigationDestination(
            icon: Icon(Icons.support_agent_outlined),
            selectedIcon: Icon(Icons.support_agent_rounded),
            label: 'Self service',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}

class OverviewTab extends StatelessWidget {
  const OverviewTab({required this.session, required this.onScan, super.key});

  final EmployeeSession session;
  final VoidCallback onScan;

  @override
  Widget build(BuildContext context) {
    final profile = session.profile;
    final attendance = session.attendanceStatus;
    return RefreshIndicator(
      onRefresh: session.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
        children: [
          if (session.error != null) ...[
            _ErrorCard(message: session.error!),
            const SizedBox(height: 16),
          ],
          Text(
            'Hello, ${profile?.fullName.split(' ').first ?? 'there'}',
            style: const TextStyle(
              color: Color(0xFF18213A),
              fontSize: 26,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            profile?.organization ?? 'Sharma Technologies',
            style: const TextStyle(color: Color(0xFF68728A), fontSize: 14),
          ),
          const SizedBox(height: 22),
          _AttendanceActionCard(
            status: attendance,
            isLoading: session.isLoading,
            onScan: onScan,
          ),
          const SizedBox(height: 24),
          const _SectionHeading(title: 'Recent attendance'),
          const SizedBox(height: 10),
          if (session.attendanceHistory.isEmpty)
            const _EmptyCard(
              icon: Icons.event_busy_outlined,
              message: 'No attendance records for this month yet.',
            )
          else
            ...session.attendanceHistory
                .take(3)
                .map((record) => _AttendanceRow(record: record)),
          const SizedBox(height: 22),
          const _SectionHeading(title: 'Employee details'),
          const SizedBox(height: 10),
          if (profile == null)
            const _EmptyCard(
              icon: Icons.person_off_outlined,
              message: 'Your employee profile is not available.',
            )
          else
            _EmployeeSummaryCard(profile: profile),
        ],
      ),
    );
  }
}

class AttendanceTab extends StatelessWidget {
  const AttendanceTab({
    required this.session,
    required this.onScan,
    super.key,
  });

  final EmployeeSession session;
  final VoidCallback onScan;

  @override
  Widget build(BuildContext context) {
    final monthParts = session.selectedMonth.split('-');
    final monthDate = DateTime(
      int.parse(monthParts[0]),
      int.parse(monthParts[1]),
    );
    return RefreshIndicator(
      onRefresh: session.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
        children: [
          if (session.error != null) ...[
            _ErrorCard(message: session.error!),
            const SizedBox(height: 16),
          ],
          _AttendanceActionCard(
            status: session.attendanceStatus,
            isLoading: session.isLoading,
            onScan: onScan,
          ),
          const SizedBox(height: 24),
          Row(
            children: [
              const Expanded(
                child: _SectionHeading(title: 'Attendance history'),
              ),
              IconButton(
                tooltip: 'Previous month',
                onPressed: () => session.selectMonth(
                  DateTime(monthDate.year, monthDate.month - 1),
                ),
                icon: const Icon(Icons.chevron_left_rounded),
              ),
              Text(
                DateFormat.yMMMM().format(monthDate),
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              IconButton(
                tooltip: 'Next month',
                onPressed: monthDate.year == DateTime.now().year &&
                        monthDate.month == DateTime.now().month
                    ? null
                    : () => session.selectMonth(
                        DateTime(monthDate.year, monthDate.month + 1),
                      ),
                icon: const Icon(Icons.chevron_right_rounded),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (session.attendanceHistory.isEmpty)
            _EmptyCard(
              icon: Icons.event_busy_outlined,
              message: 'No records for ${DateFormat.yMMMM().format(monthDate)}.',
            )
          else
            ...session.attendanceHistory.map(
              (record) => _AttendanceRow(record: record),
            ),
        ],
      ),
    );
  }
}

class ProfileTab extends StatelessWidget {
  const ProfileTab({required this.session, super.key});

  final EmployeeSession session;

  @override
  Widget build(BuildContext context) {
    final profile = session.profile;
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
      children: [
        if (session.error != null) ...[
          _ErrorCard(message: session.error!),
          const SizedBox(height: 16),
        ],
        if (profile == null)
          const _EmptyCard(
            icon: Icons.person_off_outlined,
            message: 'Your employee profile is not available.',
          )
        else ...[
          _EmployeeSummaryCard(profile: profile),
          const SizedBox(height: 18),
          _ProfileField(label: 'Employee code', value: profile.employeeCode),
          _ProfileField(label: 'Email', value: profile.email),
          _ProfileField(
            label: 'Phone',
            value: profile.phone.isEmpty ? 'Not provided' : profile.phone,
          ),
          _ProfileField(label: 'Department', value: profile.department),
          _ProfileField(label: 'Job title', value: profile.jobTitle),
          _ProfileField(
            label: 'Employment status',
            value: _humanize(profile.status),
          ),
          _ProfileField(
            label: 'Hire date',
            value: profile.hireDate == null
                ? 'Not provided'
                : DateFormat.yMMMd().format(profile.hireDate!.toLocal()),
          ),
          _ProfileField(label: 'Organization', value: profile.organization),
        ],
      ],
    );
  }
}

class _AttendanceActionCard extends StatelessWidget {
  const _AttendanceActionCard({
    required this.status,
    required this.isLoading,
    required this.onScan,
  });

  final AttendanceStatus? status;
  final bool isLoading;
  final VoidCallback onScan;

  @override
  Widget build(BuildContext context) {
    final complete = status?.nextAction == 'complete';
    final action = switch (status?.nextAction) {
      'check-in' => 'Check in',
      'check-out' => 'Check out',
      'complete' => 'Attendance complete',
      _ => 'Attendance status',
    };
    final icon = complete ? Icons.check_circle_outline : Icons.qr_code_scanner;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF2446B8), Color(0xFF4775F0)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(22),
        boxShadow: const [
          BoxShadow(
            color: Color(0x222445B8),
            blurRadius: 22,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  "Today's attendance",
                  style: TextStyle(
                    color: Color(0xFFDCE6FF),
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Icon(icon, color: Colors.white, size: 22),
            ],
          ),
          const SizedBox(height: 9),
          Text(
            action,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 24,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            status == null
                ? 'Refresh to load your attendance status.'
                : 'Date: ${status!.date}',
            style: const TextStyle(color: Color(0xFFE0E8FF), fontSize: 13),
          ),
          const SizedBox(height: 18),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed:
                  isLoading || complete || status == null ? null : onScan,
              icon: const Icon(Icons.qr_code_scanner),
              label: Text(
                complete
                    ? 'Done for today'
                    : status?.nextAction == 'check-out'
                        ? 'Scan to check out'
                        : 'Scan to check in',
              ),
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: const Color(0xFF2446B8),
                disabledBackgroundColor: const Color(0xFFB7C7F5),
                disabledForegroundColor: const Color(0xFF52669F),
                padding: const EdgeInsets.symmetric(vertical: 14),
                textStyle: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EmployeeSummaryCard extends StatelessWidget {
  const _EmployeeSummaryCard({required this.profile});

  final EmployeeProfile profile;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(17),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE7EAF1)),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 25,
            backgroundColor: const Color(0xFFE9EDFF),
            child: Text(
              profile.fullName.isEmpty
                  ? 'ST'
                  : profile.fullName.trim().substring(0, 1).toUpperCase(),
              style: const TextStyle(
                color: Color(0xFF3159D9),
                fontWeight: FontWeight.w800,
                fontSize: 19,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  profile.fullName,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '${profile.jobTitle}  |  ${profile.department}',
                  style: const TextStyle(
                    color: Color(0xFF68728A),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          const Icon(Icons.verified_user_outlined, color: Color(0xFF3159D9)),
        ],
      ),
    );
  }
}

class _AttendanceRow extends StatelessWidget {
  const _AttendanceRow({required this.record});

  final AttendanceRecord record;

  @override
  Widget build(BuildContext context) {
    final parsedDate = DateTime.tryParse(record.date);
    final title = parsedDate == null
        ? record.date
        : DateFormat('EEE, d MMM').format(parsedDate);
    final statusColor = switch (record.status) {
      'present' || 'remote' => const Color(0xFF168255),
      'leave' => const Color(0xFF7955B5),
      'half-day' => const Color(0xFFAD6A00),
      _ => const Color(0xFFB23B45),
    };
    final statusBackgroundColor = switch (record.status) {
      'present' || 'remote' => const Color(0x1A168255),
      'leave' => const Color(0x1A7955B5),
      'half-day' => const Color(0x1AAD6A00),
      _ => const Color(0x1AB23B45),
    };
    return Container(
      margin: const EdgeInsets.only(bottom: 9),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE7EAF1)),
        borderRadius: BorderRadius.circular(15),
      ),
      child: Row(
        children: [
          Container(
            height: 38,
            width: 38,
            decoration: BoxDecoration(
              color: statusBackgroundColor,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(Icons.event_available_outlined, color: statusColor),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(
                  [
                    if (record.checkIn.isNotEmpty) 'In ${record.checkIn}',
                    if (record.checkOut.isNotEmpty) 'Out ${record.checkOut}',
                    if (record.checkIn.isEmpty && record.checkOut.isEmpty)
                      'No punch times',
                  ].join('  ·  '),
                  style: const TextStyle(
                    color: Color(0xFF7A849A),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          Text(
            _humanize(record.status),
            style: TextStyle(
              color: statusColor,
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileField extends StatelessWidget {
  const _ProfileField({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 9),
      padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 13),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE7EAF1)),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(color: Color(0xFF7A849A), fontSize: 12),
          ),
          const SizedBox(height: 4),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    return Text(
      title,
      style: const TextStyle(
        color: Color(0xFF18213A),
        fontSize: 17,
        fontWeight: FontWeight.w800,
      ),
    );
  }
}

class _EmptyCard extends StatelessWidget {
  const _EmptyCard({required this.icon, required this.message});

  final IconData icon;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE7EAF1)),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Icon(icon, color: const Color(0xFF8992A6)),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(color: Color(0xFF68728A), height: 1.4),
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorCard extends StatelessWidget {
  const _ErrorCard({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF0F0),
        border: Border.all(color: const Color(0xFFFFD1D1)),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.error_outline, color: Color(0xFF9D2525), size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: Color(0xFF9D2525),
                height: 1.35,
                fontSize: 13,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

String _humanize(String value) {
  if (value.isEmpty) return 'Unknown';
  return value
      .split('-')
      .map((part) => part.isEmpty
          ? part
          : '${part[0].toUpperCase()}${part.substring(1)}')
      .join(' ');
}
