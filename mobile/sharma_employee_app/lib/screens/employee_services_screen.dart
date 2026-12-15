import 'package:file_selector/file_selector.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api_client.dart';
import '../employee_session.dart';

class EmployeeServicesScreen extends StatefulWidget {
  const EmployeeServicesScreen({required this.session, super.key});

  final EmployeeSession session;

  @override
  State<EmployeeServicesScreen> createState() => _EmployeeServicesScreenState();
}

class _EmployeeServicesScreenState extends State<EmployeeServicesScreen> {
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _accountHolderController = TextEditingController();
  final _bankNameController = TextEditingController();
  final _accountNumberController = TextEditingController();
  final _routingNumberController = TextEditingController();
  final _branchController = TextEditingController();
  final _reasonController = TextEditingController();

  List<Map<String, dynamic>> _payslips = const [];
  List<Map<String, dynamic>> _leaveRequests = const [];
  List<Map<String, dynamic>> _documents = const [];
  List<Map<String, dynamic>> _certificates = const [];
  Map<String, dynamic> _bankAccount = const {};
  DateTime? _leaveStart;
  DateTime? _leaveEnd;
  String _accountType = '';
  String? _error;
  bool _isLoading = true;
  bool _hasLoaded = false;
  bool _isSaving = false;
  bool _isUploading = false;

  @override
  void initState() {
    super.initState();
    _nameController.text = widget.session.profile?.fullName ?? '';
    _phoneController.text = widget.session.profile?.phone ?? '';
    _emailController.text = widget.session.profile?.email ?? '';
    _loadServices();
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _accountHolderController.dispose();
    _bankNameController.dispose();
    _accountNumberController.dispose();
    _routingNumberController.dispose();
    _branchController.dispose();
    _reasonController.dispose();
    super.dispose();
  }

  Future<void> _loadServices() async {
    setState(() {
      _isLoading = !_hasLoaded;
      _error = null;
    });
    try {
      final results = await Future.wait<Object>([
        widget.session.api.loadPayslips(),
        widget.session.api.loadLeaveRequests(),
        widget.session.api.loadDocuments(),
        widget.session.api.loadCertificates(),
        widget.session.api.loadBankAccount(),
      ]);
      if (!mounted) return;
      setState(() {
        _payslips = results[0] as List<Map<String, dynamic>>;
        _leaveRequests = results[1] as List<Map<String, dynamic>>;
        _documents = results[2] as List<Map<String, dynamic>>;
        _certificates = results[3] as List<Map<String, dynamic>>;
        _bankAccount = results[4] as Map<String, dynamic>;
        _accountHolderController.text =
            _bankAccount['accountHolder'] as String? ?? '';
        _bankNameController.text = _bankAccount['bankName'] as String? ?? '';
        _routingNumberController.text =
            _bankAccount['routingNumber'] as String? ?? '';
        _branchController.text = _bankAccount['branch'] as String? ?? '';
        _accountType = _bankAccount['accountType'] as String? ?? '';
        _isLoading = false;
        _hasLoaded = true;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.message;
        _isLoading = false;
        _hasLoaded = true;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString();
        _isLoading = false;
        _hasLoaded = true;
      });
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

  Future<void> _saveProfile() async {
    if (_nameController.text.trim().isEmpty) {
      _showMessage('Enter your name.', isError: true);
      return;
    }
    setState(() => _isSaving = true);
    try {
      await widget.session.api.updateEmployeeProfile(
        fullName: _nameController.text.trim(),
        phone: _phoneController.text.trim(),
      );
      await widget.session.refresh();
      if (!mounted) return;
      _showMessage('Profile updated.');
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    } on Exception catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _saveBankAccount() async {
    if (_accountType.isEmpty) {
      _showMessage('Select an account type.', isError: true);
      return;
    }
    setState(() => _isSaving = true);
    try {
      await widget.session.api.updateBankAccount({
        'accountHolder': _accountHolderController.text.trim(),
        'bankName': _bankNameController.text.trim(),
        'accountNumber': _accountNumberController.text.trim(),
        'accountType': _accountType,
        'routingNumber': _routingNumberController.text.trim(),
        'branch': _branchController.text.trim(),
      });
      _accountNumberController.clear();
      await _loadServices();
      if (mounted) _showMessage('Salary account details updated.');
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    } on Exception catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _uploadProfileImage() async {
    XFile? image;
    try {
      image = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 85,
        maxWidth: 1600,
      );
    } on Exception catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
      return;
    }
    if (image == null) return;
    setState(() => _isUploading = true);
    try {
      await widget.session.api.uploadEmployeeFile(
        path: image.path,
        fieldName: 'avatar',
        endpoint: 'api/auth/profile',
      );
      await widget.session.refresh();
      if (mounted) _showMessage('Profile photo updated.');
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    } on Exception catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  Future<void> _uploadDocument() async {
    XFile? file;
    try {
      file = await openFile(
        acceptedTypeGroups: const [
          XTypeGroup(
            label: 'Employee documents',
            extensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
          ),
        ],
      );
    } on Exception catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
      return;
    }
    final path = file?.path;
    if (path == null) return;
    setState(() => _isUploading = true);
    try {
      await widget.session.api.uploadEmployeeFile(
        path: path,
        fieldName: 'file',
        endpoint: 'api/auth/employee/documents',
      );
      await _loadServices();
      if (mounted) _showMessage('Document uploaded.');
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    } on Exception catch (error) {
      if (mounted) _showMessage(error.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  Future<void> _submitLeaveRequest() async {
    final start = _leaveStart;
    final end = _leaveEnd;
    if (start == null || end == null || end.isBefore(start)) {
      _showMessage('Choose a valid leave date range.', isError: true);
      return;
    }
    if (_reasonController.text.trim().length < 3) {
      _showMessage('Enter a reason for your leave request.', isError: true);
      return;
    }
    setState(() => _isSaving = true);
    try {
      await widget.session.api.submitLeaveRequest(
        startDate: DateFormat('yyyy-MM-dd').format(start),
        endDate: DateFormat('yyyy-MM-dd').format(end),
        reason: _reasonController.text.trim(),
      );
      _reasonController.clear();
      _leaveStart = null;
      _leaveEnd = null;
      await _loadServices();
      if (mounted) _showMessage('Leave request submitted for review.');
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _chooseLeaveDate({required bool isStart}) async {
    final selected = await showDatePicker(
      context: context,
      initialDate: (isStart ? _leaveStart : _leaveEnd) ?? DateTime.now(),
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now().add(const Duration(days: 730)),
    );
    if (selected == null) return;
    setState(() {
      if (isStart) {
        _leaveStart = selected;
        if (_leaveEnd != null && _leaveEnd!.isBefore(selected)) {
          _leaveEnd = selected;
        }
      } else {
        _leaveEnd = selected;
      }
    });
  }

  Future<void> _openLink(Object? value) async {
    if (value is! String || value.isEmpty) return;
    final uri = Uri.tryParse(value);
    if (uri == null || !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      if (mounted) _showMessage('Unable to open this file.', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    return DefaultTabController(
      length: 3,
      child: Column(
        children: [
          const TabBar(
            tabs: [
              Tab(icon: Icon(Icons.payments_outlined), text: 'Pay'),
              Tab(icon: Icon(Icons.event_available_outlined), text: 'Leave'),
              Tab(icon: Icon(Icons.person_outline_rounded), text: 'Profile'),
            ],
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: _ErrorCard(message: _error!),
            ),
          Expanded(
            child: TabBarView(
              children: [
                _buildPayslips(),
                _buildLeaveRequests(),
                _buildProfile(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPayslips() {
    return RefreshIndicator(
      onRefresh: _loadServices,
      child: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          const _SectionHeading(
            title: 'Salary slips',
            subtitle: 'Approved and paid monthly statements',
          ),
          const SizedBox(height: 12),
          if (_payslips.isEmpty)
            const _EmptyCard(
              icon: Icons.receipt_long_outlined,
              message: 'No approved salary slips are available yet.',
            )
          else
            ..._payslips.map(_buildPayslipCard),
        ],
      ),
    );
  }

  Widget _buildPayslipCard(Map<String, dynamic> payslip) {
    final period = payslip['payPeriod'] as String? ?? '';
    final date = DateTime.tryParse('$period-01');
    final currency = payslip['currency'] as String? ?? 'USD';
    String amount(Object? value) {
      final parsed = value is num ? value.toDouble() : 0.0;
      return NumberFormat.currency(name: currency).format(parsed);
    }
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: ExpansionTile(
        leading: const CircleAvatar(
          backgroundColor: Color(0xFFE9EDFF),
          child: Icon(Icons.receipt_long_outlined, color: Color(0xFF3159D9)),
        ),
        title: Text(
          date == null ? period : DateFormat.yMMMM().format(date),
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        subtitle: Text('Net pay  ${amount(payslip['netAmount'])}'),
        childrenPadding: const EdgeInsets.fromLTRB(18, 0, 18, 14),
        children: [
          const Divider(),
          _AmountRow(label: 'Gross pay', value: amount(payslip['grossAmount'])),
          _AmountRow(
            label: 'Deductions',
            value: '- ${amount(payslip['deductions'])}',
          ),
          _AmountRow(
            label: 'Net pay',
            value: amount(payslip['netAmount']),
            emphasized: true,
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: Text(
              'Status: ${(payslip['status'] as String? ?? '').toUpperCase()}',
              style: const TextStyle(
                color: Color(0xFF68728A),
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLeaveRequests() {
    return RefreshIndicator(
      onRefresh: _loadServices,
      child: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          const _SectionHeading(
            title: 'Request time off',
            subtitle: 'Send your dates and reason to your company for review',
          ),
          const SizedBox(height: 14),
          _Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _chooseLeaveDate(isStart: true),
                        icon: const Icon(Icons.calendar_today_outlined, size: 17),
                        label: Text(_dateLabel(_leaveStart)),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _chooseLeaveDate(isStart: false),
                        icon: const Icon(Icons.event_outlined, size: 17),
                        label: Text(_dateLabel(_leaveEnd)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _reasonController,
                  minLines: 3,
                  maxLines: 5,
                  maxLength: 1000,
                  decoration: const InputDecoration(
                    labelText: 'Reason for leave',
                    alignLabelWithHint: true,
                  ),
                ),
                const SizedBox(height: 8),
                FilledButton.icon(
                  onPressed: _isSaving ? null : _submitLeaveRequest,
                  icon: const Icon(Icons.send_outlined),
                  label: Text(_isSaving ? 'Submitting...' : 'Submit request'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),
          const _SectionHeading(title: 'Your requests'),
          const SizedBox(height: 10),
          if (_leaveRequests.isEmpty)
            const _EmptyCard(
              icon: Icons.event_busy_outlined,
              message: 'You have not submitted any leave requests.',
            )
          else
            ..._leaveRequests.map(_buildLeaveCard),
        ],
      ),
    );
  }

  Widget _buildLeaveCard(Map<String, dynamic> request) {
    final status = request['status'] as String? ?? 'pending';
    final start = request['startDate'] as String? ?? '';
    final end = request['endDate'] as String? ?? '';
    return _Panel(
      margin: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  start == end ? start : '$start  –  $end',
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
              _StatusBadge(status: status),
            ],
          ),
          const SizedBox(height: 7),
          Text(request['reason'] as String? ?? ''),
          if ((request['reviewNote'] as String? ?? '').isNotEmpty) ...[
            const SizedBox(height: 7),
            Text(
              'Review note: ${request['reviewNote']}',
              style: const TextStyle(color: Color(0xFF68728A), fontSize: 12),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildProfile() {
    final profile = widget.session.profile;
    return RefreshIndicator(
      onRefresh: _loadServices,
      child: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          const _SectionHeading(
            title: 'My profile',
            subtitle: 'Update your contact details and employee documents',
          ),
          const SizedBox(height: 14),
          _Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 30,
                      backgroundImage: profile?.avatarUrl.isNotEmpty == true
                          ? NetworkImage(profile!.avatarUrl)
                          : null,
                      child: profile?.avatarUrl.isNotEmpty == true
                          ? null
                          : const Icon(Icons.person_outline, size: 30),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text(
                        profile?.employeeCode ?? '',
                        style: const TextStyle(
                          color: Color(0xFF68728A),
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    OutlinedButton(
                      onPressed: _isUploading ? null : _uploadProfileImage,
                      child: Text(_isUploading ? 'Uploading...' : 'Photo'),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _nameController,
                  textCapitalization: TextCapitalization.words,
                  maxLength: 120,
                  decoration: const InputDecoration(labelText: 'Full name'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  maxLength: 30,
                  decoration: const InputDecoration(labelText: 'Phone number'),
                ),
                TextField(
                  controller: _emailController,
                  readOnly: true,
                  decoration: const InputDecoration(
                    labelText: 'Work email (managed by your company)',
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: _isSaving ? null : _saveProfile,
                  child: Text(_isSaving ? 'Saving...' : 'Save profile'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          _buildBankAccount(),
          const SizedBox(height: 16),
          _buildDocuments(),
          const SizedBox(height: 16),
          _buildCertificates(),
        ],
      ),
    );
  }

  Widget _buildBankAccount() {
    final lastFour = _bankAccount['lastFour'] as String? ?? '';
    return _Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const _SectionHeading(
            title: 'Salary account',
            subtitle: 'Your saved account number is never shown in full',
          ),
          const SizedBox(height: 12),
          if (_bankAccount['hasAccountNumber'] == true)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(
                'Current account ends in $lastFour. Leave account number blank to keep it.',
                style: const TextStyle(color: Color(0xFF68728A), fontSize: 12),
              ),
            ),
          _input(_accountHolderController, 'Account holder'),
          _input(_bankNameController, 'Bank name'),
          _input(
            _accountNumberController,
            _bankAccount['hasAccountNumber'] == true
                ? 'New account number (optional)'
                : 'Account number',
            obscureText: true,
          ),
          DropdownButtonFormField<String>(
            initialValue: _accountType.isEmpty ? null : _accountType,
            decoration: const InputDecoration(labelText: 'Account type'),
            items: const [
              DropdownMenuItem(value: 'checking', child: Text('Checking')),
              DropdownMenuItem(value: 'savings', child: Text('Savings')),
              DropdownMenuItem(value: 'current', child: Text('Current')),
              DropdownMenuItem(value: 'other', child: Text('Other')),
            ],
            onChanged: (value) => setState(() => _accountType = value ?? ''),
          ),
          _input(_routingNumberController, 'Routing / SWIFT number (optional)'),
          _input(_branchController, 'Branch (optional)'),
          const SizedBox(height: 8),
          FilledButton.tonal(
            onPressed: _isSaving ? null : _saveBankAccount,
            child: const Text('Save salary account'),
          ),
        ],
      ),
    );
  }

  Widget _buildDocuments() {
    return _Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(
                child: _SectionHeading(
                  title: 'My documents',
                  subtitle: 'Only your signed-in account can request document links',
                ),
              ),
              IconButton(
                tooltip: 'Upload document',
                onPressed: _isUploading ? null : _uploadDocument,
                icon: _isUploading
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.upload_file_outlined),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (_documents.isEmpty)
            const Text(
              'No documents uploaded yet.',
              style: TextStyle(color: Color(0xFF68728A)),
            )
          else
            ..._documents.map(
              (document) => ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.description_outlined),
                title: Text(
                  document['name'] as String? ?? 'Employee document',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(_fileSize(document['size'])),
                trailing: PopupMenuButton<String>(
                  onSelected: (action) {
                    if (action == 'open') _openLink(document['url']);
                    if (action == 'delete') _deleteDocument(document);
                  },
                  itemBuilder: (context) => const [
                    PopupMenuItem(value: 'open', child: Text('Open')),
                    PopupMenuItem(value: 'delete', child: Text('Delete')),
                  ],
                ),
                onTap: () => _openLink(document['url']),
              ),
            ),
          const Padding(
            padding: EdgeInsets.only(top: 5),
            child: Text(
              'PDF, JPG, PNG, or WebP up to 10 MB.',
              style: TextStyle(color: Color(0xFF7A849A), fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCertificates() {
    return _Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const _SectionHeading(
            title: 'Company awards',
            subtitle: 'Certificates awarded by your company',
          ),
          const SizedBox(height: 8),
          if (_certificates.isEmpty)
            const Text(
              'Company-awarded certificates will appear here.',
              style: TextStyle(color: Color(0xFF68728A)),
            )
          else
            ..._certificates.map(
              (certificate) => ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(
                  Icons.workspace_premium_outlined,
                  color: Color(0xFFB17A13),
                ),
                title: Text(certificate['title'] as String? ?? 'Certificate'),
                subtitle: Text(
                  '${certificate['issuer'] ?? 'Company'}  ·  ${_displayDate(certificate['issuedAt'])}',
                ),
                trailing: (certificate['fileUrl'] as String? ?? '').isEmpty
                    ? null
                    : const Icon(Icons.open_in_new, size: 18),
                onTap: () => _openLink(certificate['fileUrl']),
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _deleteDocument(Map<String, dynamic> document) async {
    final id = document['id'] as String?;
    if (id == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete document?'),
        content: Text(
          'Remove ${document['name'] ?? 'this document'} from your profile?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await widget.session.api.deleteEmployeeDocument(id);
      await _loadServices();
      if (mounted) _showMessage('Document deleted.');
    } on ApiException catch (error) {
      if (mounted) _showMessage(error.message, isError: true);
    }
  }

  Widget _input(
    TextEditingController controller,
    String label, {
    bool obscureText = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TextField(
        controller: controller,
        obscureText: obscureText,
        decoration: InputDecoration(labelText: label),
      ),
    );
  }

  String _dateLabel(DateTime? date) =>
      date == null ? 'Choose date' : DateFormat.yMMMd().format(date);

  String _displayDate(Object? value) {
    final parsed = DateTime.tryParse(value as String? ?? '');
    return parsed == null ? '' : DateFormat.yMMMd().format(parsed.toLocal());
  }

  String _fileSize(Object? value) {
    final bytes = value is num ? value.toInt() : 0;
    return bytes < 1024 * 1024
        ? '${(bytes / 1024).ceil()} KB'
        : '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading({required this.title, this.subtitle = ''});

  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
        ),
        if (subtitle.isNotEmpty) ...[
          const SizedBox(height: 3),
          Text(
            subtitle,
            style: const TextStyle(
              color: Color(0xFF68728A),
              height: 1.4,
              fontSize: 12,
            ),
          ),
        ],
      ],
    );
  }
}

class _Panel extends StatelessWidget {
  const _Panel({required this.child, this.margin = EdgeInsets.zero});

  final Widget child;
  final EdgeInsetsGeometry margin;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: margin,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE7EAF1)),
        borderRadius: BorderRadius.circular(17),
      ),
      child: child,
    );
  }
}

class _EmptyCard extends StatelessWidget {
  const _EmptyCard({required this.icon, required this.message});

  final IconData icon;
  final String message;

  @override
  Widget build(BuildContext context) {
    return _Panel(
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
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF0F0),
        borderRadius: BorderRadius.circular(13),
      ),
      child: Row(
        children: [
          const Icon(Icons.error_outline, color: Color(0xFF9D2525)),
          const SizedBox(width: 9),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(color: Color(0xFF9D2525)),
            ),
          ),
        ],
      ),
    );
  }
}

class _AmountRow extends StatelessWidget {
  const _AmountRow({
    required this.label,
    required this.value,
    this.emphasized = false,
  });

  final String label;
  final String value;
  final bool emphasized;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(
      fontWeight: emphasized ? FontWeight.w800 : FontWeight.w500,
      color: emphasized ? const Color(0xFF18213A) : const Color(0xFF68728A),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Expanded(child: Text(label, style: style)),
          Text(value, style: style),
        ],
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final color = switch (status) {
      'approved' || 'paid' => const Color(0xFF168255),
      'rejected' => const Color(0xFFB23B45),
      _ => const Color(0xFFAD6A00),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        status.toUpperCase(),
        style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.w800),
      ),
    );
  }
}
