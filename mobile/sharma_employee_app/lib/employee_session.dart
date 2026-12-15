import 'package:flutter/foundation.dart';

import 'api_client.dart';
import 'models.dart';

class EmployeeSession extends ChangeNotifier {
  EmployeeSession(this.api);

  final EmployeeApiClient api;
  EmployeeProfile? profile;
  AttendanceStatus? attendanceStatus;
  List<AttendanceRecord> attendanceHistory = const [];
  String selectedMonth = _formatMonth(DateTime.now());
  String? error;
  bool isAuthenticated = false;
  bool isInitializing = true;
  bool isLoading = false;
  bool _hasSelectedMonth = false;

  Future<void> initialize() async {
    try {
      isAuthenticated = (await api.storedToken())?.isNotEmpty ?? false;
      if (isAuthenticated) await refresh();
    } catch (exception) {
      error = exception.toString();
    } finally {
      isInitializing = false;
      notifyListeners();
    }
  }

  Future<void> signIn(String email, String password) async {
    isLoading = true;
    error = null;
    notifyListeners();
    try {
      await api.signIn(email, password);
      isAuthenticated = true;
      await refresh();
    } on ApiException catch (exception) {
      error = exception.message;
      if (exception.statusCode == 401) {
        await api.clearStoredToken();
        isAuthenticated = false;
      }
    } on Exception catch (exception) {
      error = exception.toString();
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<void> refresh() async {
    if (!isAuthenticated) return;
    isLoading = true;
    error = null;
    notifyListeners();
    try {
      final results = await Future.wait<Object>([
        api.loadProfile(),
        api.loadAttendanceStatus(),
      ]);
      profile = results[0] as EmployeeProfile;
      final currentStatus = results[1] as AttendanceStatus;
      attendanceStatus = currentStatus;
      if (!_hasSelectedMonth && currentStatus.date.length >= 7) {
        selectedMonth = currentStatus.date.substring(0, 7);
        _hasSelectedMonth = true;
      }
      attendanceHistory = await api.loadAttendanceHistory(selectedMonth);
      error = null;
    } on ApiException catch (exception) {
      error = exception.message;
      if (exception.statusCode == 401) {
        await api.clearStoredToken();
        isAuthenticated = false;
        profile = null;
        attendanceStatus = null;
        attendanceHistory = const [];
      }
    } on Exception catch (exception) {
      error = exception.toString();
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<void> selectMonth(DateTime month) async {
    selectedMonth = _formatMonth(month);
    _hasSelectedMonth = true;
    isLoading = true;
    error = null;
    notifyListeners();
    try {
      attendanceHistory = await api.loadAttendanceHistory(selectedMonth);
      error = null;
    } on ApiException catch (exception) {
      error = exception.message;
      if (exception.statusCode == 401) {
        await api.clearStoredToken();
        isAuthenticated = false;
      }
    } on Exception catch (exception) {
      error = exception.toString();
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<AttendanceReceipt> recordAttendance({
    required String token,
    required Map<String, double>? location,
  }) async {
    final deviceId = await api.attendanceDeviceId();
    final receipt = await api.recordAttendance(
      token: token,
      deviceId: deviceId,
      location: location,
    );
    await refresh();
    return receipt;
  }

  Future<void> signOut() async {
    try {
      await api.signOut();
    } finally {
      isAuthenticated = false;
      profile = null;
      attendanceStatus = null;
      attendanceHistory = const [];
      selectedMonth = _formatMonth(DateTime.now());
      _hasSelectedMonth = false;
      error = null;
      notifyListeners();
    }
  }

  static String _formatMonth(DateTime value) =>
      '${value.year.toString().padLeft(4, '0')}-${value.month.toString().padLeft(2, '0')}';
}
