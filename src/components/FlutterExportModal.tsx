import React, { useState } from 'react';
import { Check, Code2, Copy, Download, X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

const PUBSPEC_YAML = `name: auraclock_flutter
description: Apple iOS Liquid Glass Clock, Google Clock Suite, Home Widgets & Open-Meteo Weather.
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.3.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  cupertino_icons: ^1.0.8
  http: ^1.2.2
  geolocator: ^13.0.1
  shared_preferences: ^2.3.2
  audioplayers: ^6.1.0
  home_widget: ^0.7.0
  intl: ^0.19.0

flutter:
  uses-material-design: true`;

const MAIN_DART = `import 'dart:async';
import 'dart:convert';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:home_widget/home_widget.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const AuraClockApp());
}

class AuraClockApp extends StatefulWidget {
  const AuraClockApp({super.key});

  @override
  State<AuraClockApp> createState() => _AuraClockAppState();
}

class _AuraClockAppState extends State<AuraClockApp> {
  ThemeMode _themeMode = ThemeMode.dark;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AuraClock',
      debugShowCheckedModeBanner: false,
      themeMode: _themeMode,
      theme: ThemeData(
        brightness: Brightness.light,
        scaffoldBackgroundColor: const Color(0xFFEDF2F8),
        useMaterial3: true,
      ),
      darkTheme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF070B14),
        useMaterial3: true,
      ),
      home: ClockHomeScreen(
        isDark: _themeMode == ThemeMode.dark,
        onToggleTheme: () => setState(() {
          _themeMode = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
        }),
      ),
    );
  }
}

class GlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  const GlassCard({super.key, required this.child, this.padding = const EdgeInsets.all(20)});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ClipRRect(
      borderRadius: BorderRadius.circular(28),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
        child: Container(
          padding: padding,
          decoration: BoxDecoration(
            color: isDark ? const Color(0x9E111827) : const Color(0xADFFFFFF),
            borderRadius: BorderRadius.circular(28),
            border: Border.all(
              color: isDark ? Colors.white.withOpacity(0.14) : Colors.black.withOpacity(0.08),
            ),
          ),
          child: child,
        ),
      ),
    );
  }
}

class ClockHomeScreen extends StatefulWidget {
  final bool isDark;
  final VoidCallback onToggleTheme;
  const ClockHomeScreen({super.key, required this.isDark, required this.onToggleTheme});

  @override
  State<ClockHomeScreen> createState() => _ClockHomeScreenState();
}

class _ClockHomeScreenState extends State<ClockHomeScreen> {
  int _tab = 0;
  DateTime _now = DateTime.now();
  Timer? _ticker;
  double? _tempC;
  int? _usAqi;
  String _city = 'Syncing GPS...';

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      setState(() => _now = DateTime.now());
    });
    _loadLiveEnvironment();
  }

  Future<void> _loadLiveEnvironment() async {
    try {
      final pos = await Geolocator.getCurrentPosition();
      final wxRes = await http.get(Uri.parse(
        'https://api.open-meteo.com/v1/forecast?latitude=\${pos.latitude}&longitude=\${pos.longitude}&current=temperature_2m,weather_code&timezone=auto',
      ));
      final aqiRes = await http.get(Uri.parse(
        'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=\${pos.latitude}&longitude=\${pos.longitude}&current=us_aqi&timezone=auto',
      ));
      final wx = jsonDecode(wxRes.body)['current'];
      final aqi = jsonDecode(aqiRes.body)['current'];
      setState(() {
        _tempC = (wx['temperature_2m'] as num).toDouble();
        _usAqi = (aqi['us_aqi'] as num).toInt();
        _city = 'Local Environment';
      });
      // Sync data to Android Home-Screen Widget (home_widget)
      await HomeWidget.saveWidgetData('clock_time', DateFormat('HH:mm').format(_now));
      await HomeWidget.saveWidgetData('weather_temp', '\${_tempC?.round()}°C');
      await HomeWidget.updateWidget(androidName: 'AuraClockWidgetProvider');
    } catch (_) {
      setState(() => _city = 'Location Offline');
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('AuraClock', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          IconButton(
            onPressed: widget.onToggleTheme,
            icon: Icon(widget.isDark ? Icons.light_mode : Icons.dark_mode),
          ),
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            GlassCard(
              child: Column(
                children: [
                  Text(DateFormat('EEEE, MMM d').format(_now)),
                  const SizedBox(height: 8),
                  Text(
                    DateFormat('hh:mm:ss a').format(_now),
                    style: const TextStyle(fontSize: 40, fontWeight: FontWeight.bold),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            GlassCard(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(_city, style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text(_tempC != null ? '\${_tempC!.round()}°C · AQI \${_usAqi ?? "--"}' : 'Loading...'),
                ],
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.schedule), label: 'Clock'),
          NavigationDestination(icon: Icon(Icons.alarm), label: 'Alarm'),
          NavigationDestination(icon: Icon(Icons.hourglass_bottom), label: 'Timer'),
          NavigationDestination(icon: Icon(Icons.timer), label: 'Stopwatch'),
          NavigationDestination(icon: Icon(Icons.bedtime), label: 'Bedtime'),
        ],
      ),
    );
  }
}`;

export const FlutterExportModal: React.FC<Props> = ({ open, onClose }) => {
  const [activeFile, setActiveFile] = useState<'main.dart' | 'pubspec.yaml'>('main.dart');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const content = activeFile === 'main.dart' ? MAIN_DART : PUBSPEC_YAML;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="glass-panel-strong w-full max-w-3xl rounded-3xl p-6 space-y-4 max-h-[88vh] flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-sky-600 dark:text-sky-400 font-semibold">
              <Code2 className="w-4 h-4" />
              Flutter &amp; Android APK Starter Code
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              Export Dart Code for Local APK Build
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              AI Studio runs this live app as an installable Web PWA. Copy or download these Flutter files and run{' '}
              <code className="font-clock">flutter build apk</code> locally to package a native Android APK with{' '}
              <code className="font-clock">home_widget</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Flutter export"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/5 dark:bg-white/10">
            <button
              type="button"
              onClick={() => setActiveFile('main.dart')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                activeFile === 'main.dart'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              lib/main.dart
            </button>
            <button
              type="button"
              onClick={() => setActiveFile('pubspec.yaml')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                activeFile === 'pubspec.yaml'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              pubspec.yaml
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-xs font-semibold flex items-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[44px] px-4 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Download {activeFile}
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto rounded-2xl bg-slate-950 text-slate-100 p-4 font-clock text-xs leading-relaxed">
          <code>{content}</code>
        </pre>
      </div>
    </div>
  );
};
