import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

import 'models.dart';

const _sessionTokenKey = 'employee-session-token';
const _attendanceDeviceKey = 'attendance-device-id';
const _configuredApiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'https://www.sharmatechnologies.com',
);

class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class AttendanceReceipt {
  const AttendanceReceipt({required this.message, required this.time});

  final String message;
  final String time;
}

class EmployeeApiClient {
  EmployeeApiClient({
    http.Client? client,
    FlutterSecureStorage? storage,
    String? baseUrl,
  })  : _client = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage(),
        _baseUrl = _parseBaseUrl(baseUrl ?? _configuredApiBaseUrl);

  final http.Client _client;
  final FlutterSecureStorage _storage;
  final Uri _baseUrl;

  static Uri _parseBaseUrl(String value) {
    final uri = Uri.tryParse(value);
    if (uri == null ||
        !uri.hasAuthority ||
        !const ['http', 'https'].contains(uri.scheme) ||
        uri.host.isEmpty) {
      throw StateError(
        'Set API_BASE_URL to the HTTPS origin of the Sharma Technologies backend.',
      );
    }
    return uri.replace(path: '/', query: null, fragment: null);
  }

  Uri _endpoint(String path) => _baseUrl.resolve(path);

  Future<String?> storedToken() => _storage.read(key: _sessionTokenKey);

  Future<void> clearStoredToken() => _storage.delete(key: _sessionTokenKey);

  Future<void> signIn(String email, String password) async {
    final result = await _request(
      'POST',
      'api/auth/login',
      body: {'email': email.trim(), 'password': password},
    );
    if (result['requiresMfa'] == true) {
      throw const ApiException(
        'MFA administrator accounts cannot sign in to this employee app.',
        statusCode: 403,
      );
    }

    final user = result['user'];
    final token = user is Map<String, dynamic> ? user['token'] : null;
    if (token is! String || token.isEmpty) {
      throw const ApiException('The server did not return a valid session.');
    }
    await _storage.write(key: _sessionTokenKey, value: token);
  }

  Future<void> signOut() async {
    try {
      await _request('POST', 'api/auth/logout');
    } finally {
      await clearStoredToken();
    }
  }

  Future<EmployeeProfile> loadProfile() async {
    final result = await _request('GET', 'api/auth/employee');
    final data = result['data'];
    if (data is! Map<String, dynamic>) {
      throw const ApiException('The server returned an invalid employee profile.');
    }
    return EmployeeProfile.fromJson(data);
  }

  Future<AttendanceStatus> loadAttendanceStatus() async {
    final result = await _request(
      'GET',
      'api/auth/payroll-attendance/attendance/scan',
    );
    final data = result['data'];
    if (data is! Map<String, dynamic>) {
      throw const ApiException('The server returned an invalid attendance status.');
    }
    return AttendanceStatus.fromJson(data);
  }

  Future<List<AttendanceRecord>> loadAttendanceHistory(String month) async {
    final uri = _endpoint('api/auth/employee/attendance')
        .replace(queryParameters: {'month': month});
    final result = await _request(
      'GET',
      'api/auth/employee/attendance',
      uri: uri,
    );
    final data = result['data'];
    if (data is! List) {
      throw const ApiException('The server returned invalid attendance history.');
    }
    return data
        .whereType<Map<String, dynamic>>()
        .map(AttendanceRecord.fromJson)
        .toList(growable: false);
  }

  Future<List<Map<String, dynamic>>> loadPayslips() =>
      _loadList('api/auth/employee/payroll');

  Future<List<Map<String, dynamic>>> loadLeaveRequests() =>
      _loadList('api/auth/employee/leave');

  Future<List<Map<String, dynamic>>> loadDocuments() =>
      _loadList('api/auth/employee/documents');

  Future<List<Map<String, dynamic>>> loadCertificates() =>
      _loadList('api/auth/employee/certificates');

  Future<Map<String, dynamic>> loadBankAccount() async {
    final result = await _request('GET', 'api/auth/employee/bank-account');
    final data = result['data'];
    if (data is! Map<String, dynamic>) {
      throw const ApiException('The server returned invalid bank details.');
    }
    return data;
  }

  Future<void> updateEmployeeProfile({
    required String fullName,
    required String phone,
  }) async {
    await _request(
      'PATCH',
      'api/auth/employee/profile',
      body: {'fullName': fullName, 'phone': phone},
    );
  }

  Future<void> updateBankAccount(Map<String, Object> details) async {
    await _request(
      'PUT',
      'api/auth/employee/bank-account',
      body: details,
    );
  }

  Future<void> submitLeaveRequest({
    required String startDate,
    required String endDate,
    required String reason,
  }) async {
    await _request(
      'POST',
      'api/auth/employee/leave',
      body: {'startDate': startDate, 'endDate': endDate, 'reason': reason},
    );
  }

  Future<void> uploadEmployeeFile({
    required String path,
    required String fieldName,
    required String endpoint,
  }) async {
    await _upload(path: path, fieldName: fieldName, endpoint: endpoint);
  }

  Future<void> deleteEmployeeDocument(String id) async {
    await _request('DELETE', 'api/auth/employee/documents/$id');
  }

  Future<List<Map<String, dynamic>>> _loadList(String path) async {
    final result = await _request('GET', path);
    final data = result['data'];
    if (data is! List) {
      throw const ApiException('The server returned an invalid list.');
    }
    return data.whereType<Map<String, dynamic>>().toList(growable: false);
  }

  Future<Map<String, dynamic>> _upload({
    required String path,
    required String fieldName,
    required String endpoint,
  }) async {
    final token = await storedToken();
    final request = http.MultipartRequest('POST', _endpoint(endpoint))
      ..headers['Accept'] = 'application/json';
    if (token != null && token.isNotEmpty) {
      request.headers['Cookie'] = 'token=$token';
    }
    request.files.add(await http.MultipartFile.fromPath(fieldName, path));

    try {
      final streamed = await _client.send(request).timeout(
            const Duration(seconds: 45),
          );
      final response = await http.Response.fromStream(streamed);
      final Object? decoded;
      try {
        decoded = jsonDecode(response.body);
      } on FormatException {
        throw const ApiException('The server returned an invalid response.');
      }
      if (decoded is! Map<String, dynamic>) {
        throw const ApiException('The server returned an invalid response.');
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        final message = decoded['error'] ?? decoded['message'];
        throw ApiException(
          message is String ? message : 'The upload could not be completed.',
          statusCode: response.statusCode,
        );
      }
      return decoded;
    } on SocketException {
      throw const ApiException(
        'Unable to reach the server. Check your connection and try again.',
      );
    } on http.ClientException {
      throw const ApiException(
        'Unable to reach the server. Check your connection and try again.',
      );
    } on TimeoutException {
      throw const ApiException('The upload took too long to complete.');
    }
  }

  Future<String> attendanceDeviceId() async {
    final existing = await _storage.read(key: _attendanceDeviceKey);
    if (existing != null && existing.length >= 16) return existing;

    final random = Random.secure();
    final deviceId = List.generate(
      24,
      (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join();
    await _storage.write(key: _attendanceDeviceKey, value: deviceId);
    return deviceId;
  }

  Future<AttendanceReceipt> recordAttendance({
    required String token,
    required String deviceId,
    Map<String, double>? location,
  }) async {
    final body = <String, Object>{
      'token': token,
      'deviceId': deviceId,
      if (location != null) ...location,
    };
    final result = await _request(
      'POST',
      'api/auth/payroll-attendance/attendance/scan',
      body: body,
    );
    final data = result['data'];
    if (data is! Map<String, dynamic>) {
      throw const ApiException('The server returned an invalid attendance receipt.');
    }
    return AttendanceReceipt(
      message: result['message'] is String
          ? result['message'] as String
          : 'Attendance recorded.',
      time: data['time'] is String ? data['time'] as String : '',
    );
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Uri? uri,
    Map<String, Object>? body,
  }) async {
    final token = await storedToken();
    final headers = <String, String>{'Accept': 'application/json'};
    if (token != null && token.isNotEmpty) {
      headers['Cookie'] = 'token=$token';
    }
    if (body != null) headers['Content-Type'] = 'application/json';

    final request = http.Request(method, uri ?? _endpoint(path))
      ..headers.addAll(headers);
    if (body != null) request.body = jsonEncode(body);

    try {
      final streamed = await _client.send(request).timeout(
            const Duration(seconds: 25),
          );
      final response = await http.Response.fromStream(streamed);
      final Object? decoded;
      try {
        decoded = jsonDecode(response.body);
      } on FormatException {
        throw const ApiException('The server returned an invalid response.');
      }
      if (decoded is! Map<String, dynamic>) {
        throw const ApiException('The server returned an invalid response.');
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        final message = decoded['error'] ?? decoded['message'];
        throw ApiException(
          message is String ? message : 'The request could not be completed.',
          statusCode: response.statusCode,
        );
      }
      return decoded;
    } on SocketException {
      throw const ApiException(
        'Unable to reach the server. Check your connection and try again.',
      );
    } on http.ClientException {
      throw const ApiException(
        'Unable to reach the server. Check your connection and try again.',
      );
    } on TimeoutException {
      throw const ApiException('The server took too long to respond.');
    }
  }

  void close() => _client.close();
}
