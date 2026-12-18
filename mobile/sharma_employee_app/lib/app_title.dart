import 'app_title_native.dart'
    if (dart.library.html) 'app_title_web.dart';

Future<void> setSharmaPageTitle(String pageTitle) {
  return setApplicationDocumentTitle('Sharma Technologies | $pageTitle');
}
