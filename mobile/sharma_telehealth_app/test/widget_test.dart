// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter_test/flutter_test.dart';

import 'package:sharma_telehealth_app/main.dart';

void main() {
  testWidgets('Telehealth role entry renders', (WidgetTester tester) async {
    await tester.pumpWidget(const SharmaTelehealthApp());
    expect(find.text('Care, wherever you are'), findsOneWidget);
    expect(find.text('Patient'), findsWidgets);
    expect(find.text('Doctor'), findsWidgets);
  });
}
