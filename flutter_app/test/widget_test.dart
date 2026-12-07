// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:auraclock/main.dart';

void main() {
  testWidgets('AuraClock renders title and navigation tabs', (WidgetTester tester) async {
    await tester.pumpWidget(const AuraClockApp());
    expect(find.text('AuraClock'), findsOneWidget);
    expect(find.byIcon(Icons.alarm), findsOneWidget);
    expect(find.byIcon(Icons.schedule), findsOneWidget);
  });
}
