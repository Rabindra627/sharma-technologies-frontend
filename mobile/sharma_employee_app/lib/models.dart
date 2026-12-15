class EmployeeProfile {
  const EmployeeProfile({
    required this.employeeCode,
    required this.fullName,
    required this.email,
    required this.phone,
    required this.department,
    required this.jobTitle,
    required this.status,
    required this.organization,
    required this.hireDate,
    required this.attendanceLocationRequired,
    required this.avatarUrl,
  });

  final String employeeCode;
  final String fullName;
  final String email;
  final String phone;
  final String department;
  final String jobTitle;
  final String status;
  final String organization;
  final DateTime? hireDate;
  final bool attendanceLocationRequired;
  final String avatarUrl;

  factory EmployeeProfile.fromJson(Map<String, dynamic> json) {
    return EmployeeProfile(
      employeeCode: _text(json['employeeCode']),
      fullName: _text(json['fullName']),
      email: _text(json['email']),
      phone: _text(json['phone']),
      department: _text(json['department']),
      jobTitle: _text(json['jobTitle']),
      status: _text(json['status']),
      organization: _text(json['organization']),
      hireDate: DateTime.tryParse(_text(json['hireDate'])),
      attendanceLocationRequired: json['attendanceLocationRequired'] == true,
      avatarUrl: _text(json['avatarUrl']),
    );
  }
}

class AttendanceStatus {
  const AttendanceStatus({
    required this.date,
    required this.nextAction,
    required this.employeeCode,
    required this.fullName,
  });

  final String date;
  final String nextAction;
  final String employeeCode;
  final String fullName;

  factory AttendanceStatus.fromJson(Map<String, dynamic> json) {
    return AttendanceStatus(
      date: _text(json['date']),
      nextAction: _text(json['nextAction']),
      employeeCode: _text(json['employeeCode']),
      fullName: _text(json['fullName']),
    );
  }
}

class AttendanceRecord {
  const AttendanceRecord({
    required this.date,
    required this.status,
    required this.checkIn,
    required this.checkOut,
    required this.source,
  });

  final String date;
  final String status;
  final String checkIn;
  final String checkOut;
  final String source;

  factory AttendanceRecord.fromJson(Map<String, dynamic> json) {
    return AttendanceRecord(
      date: _text(json['date']),
      status: _text(json['status']),
      checkIn: _text(json['checkIn']),
      checkOut: _text(json['checkOut']),
      source: _text(json['source']),
    );
  }
}

String _text(Object? value) => value is String ? value : '';
