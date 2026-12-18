import 'package:flutter/services.dart';

Future<void> setApplicationDocumentTitle(String title) {
  return SystemChrome.setApplicationSwitcherDescription(
    ApplicationSwitcherDescription(
      label: title,
      primaryColor: 0,
    ),
  );
}
