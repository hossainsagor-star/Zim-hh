// ignore_for_file: deprecated_member_use
import 'dart:async';
import 'dart:math' as math;
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'services/weather_service.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runZonedGuarded(() {
    runApp(const AuraClockApp());
  }, (error, stack) {
    debugPrint('AuraClock error: $error');
  });
}

class AuraClockApp extends StatefulWidget {
  const AuraClockApp({super.key});

  @override
  State<AuraClockApp> createState() => _AuraClockAppState();
}

class _AuraClockAppState extends State<AuraClockApp> {
  ThemeMode _themeMode = ThemeMode.dark;

  @override
  void initState() {
    super.initState();
    _loadTheme();
  }

  Future<void> _loadTheme() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString('auraclock_theme');
      if (!mounted) return;
      if (saved == 'light') {
        setState(() => _themeMode = ThemeMode.light);
      }
    } catch (_) {}
  }

  Future<void> _toggleTheme() async {
    final next = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    setState(() => _themeMode = next);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('auraclock_theme', next == ThemeMode.dark ? 'dark' : 'light');
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AuraClock',
      debugShowCheckedModeBanner: false,
      themeMode: _themeMode,
      theme: ThemeData(
        brightness: Brightness.light,
        scaffoldBackgroundColor: const Color(0xFFEDF2F8),
        colorSchemeSeed: const Color(0xFF007AFF),
        useMaterial3: true,
      ),
      darkTheme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF070B14),
        colorSchemeSeed: const Color(0xFF38BDF8),
        useMaterial3: true,
      ),
      home: ClockShell(
        isDark: _themeMode == ThemeMode.dark,
        onToggleTheme: _toggleTheme,
      ),
    );
  }
}

class GlassSurface extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;

  const GlassSurface({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
  });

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
            color: isDark ? const Color(0x9E111827) : const Color(0xB3FFFFFF),
            borderRadius: BorderRadius.circular(28),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.14)
                  : Colors.black.withValues(alpha: 0.08),
            ),
          ),
          child: child,
        ),
      ),
    );
  }
}

class AlarmEntry {
  final String id;
  final TimeOfDay time;
  final String label;
  bool enabled;
  final String soundName;

  AlarmEntry({
    required this.id,
    required this.time,
    required this.label,
    required this.enabled,
    required this.soundName,
  });
}

class TimerEntry {
  final String id;
  final String label;
  Duration total;
  Duration remaining;
  bool running;

  TimerEntry({
    required this.id,
    required this.label,
    required this.total,
    required this.remaining,
    this.running = false,
  });
}

class ClockShell extends StatefulWidget {
  final bool isDark;
  final VoidCallback onToggleTheme;

  const ClockShell({
    super.key,
    required this.isDark,
    required this.onToggleTheme,
  });

  @override
  State<ClockShell> createState() => _ClockShellState();
}

class _ClockShellState extends State<ClockShell> {
  int _tab = 0;
  DateTime _now = DateTime.now();
  Timer? _clockTicker;
  Timer? _timerTicker;
  Timer? _swTicker;

  bool _useFahrenheit = false;
  bool _analogMode = false;

  EnvironmentSnapshot? _env;
  bool _loadingEnv = false;
  String? _envError;
  double _currentLat = 23.8103;
  double _currentLon = 90.4125;
  String _currentCity = 'Dhaka';

  final List<AlarmEntry> _alarms = [
    AlarmEntry(
      id: 'a1',
      time: const TimeOfDay(hour: 6, minute: 30),
      label: 'Morning Sunrise',
      enabled: true,
      soundName: 'Dawn Breeze',
    ),
    AlarmEntry(
      id: 'a2',
      time: const TimeOfDay(hour: 8, minute: 0),
      label: 'Weekend Brunch',
      enabled: false,
      soundName: 'Crystal Glass',
    ),
  ];

  final List<CitySearchItem> _worldCities = [
    const CitySearchItem(
      name: 'Dhaka',
      country: 'Bangladesh',
      timezone: 'Asia/Dhaka',
      latitude: 23.8103,
      longitude: 90.4125,
    ),
    const CitySearchItem(
      name: 'Tokyo',
      country: 'Japan',
      timezone: 'Asia/Tokyo',
      latitude: 35.6762,
      longitude: 139.6503,
    ),
  ];

  final List<TimerEntry> _timers = [
    TimerEntry(
      id: 't1',
      label: 'Focus 5m',
      total: const Duration(minutes: 5),
      remaining: const Duration(minutes: 5),
    ),
  ];

  Duration _swElapsed = Duration.zero;
  bool _swRunning = false;
  final List<Duration> _laps = [];

  TimeOfDay _bedtime = const TimeOfDay(hour: 23, minute: 0);
  TimeOfDay _wakeTime = const TimeOfDay(hour: 6, minute: 45);
  bool _bedtimeEnabled = true;

  String _lastTriggeredMinute = '';

  @override
  void initState() {
    super.initState();
    _clockTicker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      final current = DateTime.now();
      setState(() => _now = current);
      _checkAlarms(current);
    });
    _timerTicker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      bool changed = false;
      for (final t in _timers) {
        if (t.running && t.remaining.inSeconds > 0) {
          t.remaining -= const Duration(seconds: 1);
          changed = true;
          if (t.remaining.inSeconds == 0) {
            t.running = false;
            SystemSound.play(SystemSoundType.alert);
            HapticFeedback.heavyImpact();
          }
        }
      }
      if (changed) setState(() {});
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      _syncEnvironment(useGps: false);
    });
  }

  @override
  void dispose() {
    _clockTicker?.cancel();
    _timerTicker?.cancel();
    _swTicker?.cancel();
    super.dispose();
  }

  void _checkAlarms(DateTime current) {
    final stamp = '${current.year}-${current.month}-${current.day}-${current.hour}:${current.minute}';
    if (current.second != 0 || _lastTriggeredMinute == stamp) return;
    for (final a in _alarms) {
      if (a.enabled && a.time.hour == current.hour && a.time.minute == current.minute) {
        _lastTriggeredMinute = stamp;
        _triggerAlarmDialog(a);
        break;
      }
    }
  }

  void _triggerAlarmDialog(AlarmEntry alarm) {
    SystemSound.play(SystemSoundType.alert);
    HapticFeedback.heavyImpact();
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: Text(alarm.label),
        content: Text('${alarm.time.format(ctx)} · ${alarm.soundName}'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Snooze 10m'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Dismiss'),
          ),
        ],
      ),
    );
  }

  Future<void> _syncEnvironment({bool useGps = false}) async {
    if (!mounted) return;
    setState(() {
      _loadingEnv = true;
      _envError = null;
    });
    try {
      if (useGps) {
        final pos = await WeatherService.tryGetGpsPosition();
        if (pos != null) {
          _currentLat = pos.latitude;
          _currentLon = pos.longitude;
          _currentCity = 'Current GPS';
        }
      }
      final snap = await WeatherService.fetchEnvironment(
        latitude: _currentLat,
        longitude: _currentLon,
        locationName: _currentCity,
      );
      if (!mounted) return;
      setState(() => _env = snap);
    } catch (_) {
      if (!mounted) return;
      setState(() => _envError = 'Tap refresh when online to load live weather');
    } finally {
      if (mounted) setState(() => _loadingEnv = false);
    }
  }

  Future<void> _openCitySearch({required bool forWeather}) async {
    final controller = TextEditingController();
    List<CitySearchItem> results = [];
    bool searching = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: controller,
                decoration: const InputDecoration(
                  hintText: 'Search city (e.g. Dhaka, London, Tokyo)',
                  prefixIcon: Icon(Icons.search),
                  border: OutlineInputBorder(),
                ),
                onChanged: (q) async {
                  if (q.trim().length < 2) {
                    setModalState(() => results = []);
                    return;
                  }
                  setModalState(() => searching = true);
                  final found = await WeatherService.searchCities(q);
                  if (!ctx.mounted) return;
                  setModalState(() {
                    results = found;
                    searching = false;
                  });
                },
              ),
              const SizedBox(height: 12),
              if (searching) const LinearProgressIndicator(),
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 260),
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: results.length,
                  itemBuilder: (_, i) {
                    final city = results[i];
                    return ListTile(
                      title: Text(city.name),
                      subtitle: Text('${city.country} · ${city.timezone}'),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        if (forWeather) {
                          _currentLat = city.latitude;
                          _currentLon = city.longitude;
                          _currentCity = city.name;
                          _syncEnvironment(useGps: false);
                        } else {
                          setState(() => _worldCities.add(city));
                        }
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _fmtTemp(double c) {
    final val = _useFahrenheit ? (c * 9 / 5 + 32) : c;
    return '${val.round()}°${_useFahrenheit ? 'F' : 'C'}';
  }

  void _toggleStopwatch() {
    if (_swRunning) {
      _swTicker?.cancel();
      setState(() => _swRunning = false);
    } else {
      _swTicker = Timer.periodic(const Duration(milliseconds: 50), (_) {
        if (!mounted) return;
        setState(() => _swElapsed += const Duration(milliseconds: 50));
      });
      setState(() => _swRunning = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = widget.isDark;
    return Container(
      decoration: BoxDecoration(
        gradient: RadialGradient(
          center: const Alignment(-0.7, -0.8),
          radius: 1.5,
          colors: isDark
              ? const [Color(0xFF0E1B33), Color(0xFF070B14)]
              : const [Color(0xFFDCEBFF), Color(0xFFEDF2F8)],
        ),
      ),
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: const Text(
            'AuraClock',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
          actions: [
            TextButton(
              onPressed: () => setState(() => _useFahrenheit = !_useFahrenheit),
              child: Text(_useFahrenheit ? '°F' : '°C'),
            ),
            IconButton(
              tooltip: 'Toggle Dark / Light Glass',
              onPressed: widget.onToggleTheme,
              icon: Icon(isDark ? Icons.light_mode : Icons.dark_mode),
            ),
          ],
        ),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          children: [
            _buildEnvironmentCard(),
            const SizedBox(height: 16),
            if (_tab == 0) _buildClockTab(),
            if (_tab == 1) _buildAlarmTab(),
            if (_tab == 2) _buildTimerTab(),
            if (_tab == 3) _buildStopwatchTab(),
            if (_tab == 4) _buildBedtimeTab(),
            if (_tab == 5) _buildWidgetsTab(),
          ],
        ),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: (idx) => setState(() => _tab = idx),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.schedule), label: 'Clock'),
            NavigationDestination(icon: Icon(Icons.alarm), label: 'Alarm'),
            NavigationDestination(icon: Icon(Icons.hourglass_bottom), label: 'Timer'),
            NavigationDestination(icon: Icon(Icons.timer), label: 'Stopwatch'),
            NavigationDestination(icon: Icon(Icons.bedtime), label: 'Bedtime'),
            NavigationDestination(icon: Icon(Icons.widgets_outlined), label: 'Widgets'),
          ],
        ),
      ),
    );
  }

  Widget _buildEnvironmentCard() {
    final env = _env;
    return GlassSurface(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      env?.locationName ?? _currentCity,
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      env == null
                          ? (_envError ?? 'Open-Meteo Real-Time')
                          : '${WeatherService.describeWeather(env.weatherCode, env.isDay)} · Feels ${_fmtTemp(env.feelsLikeC)}',
                      style: TextStyle(
                        fontSize: 12,
                        color: Theme.of(context).textTheme.bodySmall?.color,
                      ),
                    ),
                  ],
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    tooltip: 'Search city weather',
                    onPressed: () => _openCitySearch(forWeather: true),
                    icon: const Icon(Icons.search),
                  ),
                  IconButton(
                    tooltip: 'Use GPS location',
                    onPressed: _loadingEnv ? null : () => _syncEnvironment(useGps: true),
                    icon: _loadingEnv
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.my_location),
                  ),
                ],
              ),
            ],
          ),
          if (env != null) ...[
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  _fmtTemp(env.tempC),
                  style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w700),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      'US AQI ${env.usAqi} (${WeatherService.describeAqi(env.usAqi)})',
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    Text(
                      'Humidity ${env.humidity}% · Wind ${env.windKmh.round()} km/h',
                      style: const TextStyle(fontSize: 12),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildClockTab() {
    return Column(
      children: [
        GlassSurface(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(DateFormat('EEEE, MMM d').format(_now)),
                  TextButton(
                    onPressed: () => setState(() => _analogMode = !_analogMode),
                    child: Text(_analogMode ? 'Digital' : 'Analog'),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (_analogMode)
                SizedBox(
                  width: 170,
                  height: 170,
                  child: CustomPaint(painter: _AnalogPainter(_now, widget.isDark)),
                ),
              const SizedBox(height: 8),
              Text(
                DateFormat('hh:mm:ss a').format(_now),
                style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w700),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton.icon(
            onPressed: () => _openCitySearch(forWeather: false),
            icon: const Icon(Icons.add),
            label: const Text('Add City'),
          ),
        ),
        ..._worldCities.map(
          (c) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: GlassSurface(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                      Text('${c.country} · ${c.timezone}', style: const TextStyle(fontSize: 12)),
                    ],
                  ),
                  Text(
                    DateFormat('hh:mm a').format(_now),
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAlarmTab() {
    return Column(
      children: [
        Align(
          alignment: Alignment.centerRight,
          child: FilledButton.icon(
            onPressed: () async {
              final picked = await showTimePicker(
                context: context,
                initialTime: const TimeOfDay(hour: 7, minute: 0),
              );
              if (picked == null) return;
              setState(() {
                _alarms.insert(
                  0,
                  AlarmEntry(
                    id: DateTime.now().millisecondsSinceEpoch.toString(),
                    time: picked,
                    label: 'Alarm',
                    enabled: true,
                    soundName: 'Dawn Breeze',
                  ),
                );
              });
            },
            icon: const Icon(Icons.add),
            label: const Text('Add Alarm'),
          ),
        ),
        const SizedBox(height: 12),
        ..._alarms.map(
          (a) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: GlassSurface(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        a.time.format(context),
                        style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w700),
                      ),
                      Text('${a.label} · ${a.soundName}', style: const TextStyle(fontSize: 12)),
                      TextButton(
                        onPressed: () => _triggerAlarmDialog(a),
                        child: const Text('Test Ring'),
                      ),
                    ],
                  ),
                  Switch(
                    value: a.enabled,
                    onChanged: (v) => setState(() => a.enabled = v),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildTimerTab() {
    return Column(
      children: [
        Wrap(
          spacing: 8,
          children: [1, 5, 10, 15, 30].map((m) {
            return ActionChip(
              label: Text('+ ${m}m'),
              onPressed: () {
                setState(() {
                  _timers.insert(
                    0,
                    TimerEntry(
                      id: DateTime.now().millisecondsSinceEpoch.toString(),
                      label: '$m min Timer',
                      total: Duration(minutes: m),
                      remaining: Duration(minutes: m),
                      running: true,
                    ),
                  );
                });
              },
            );
          }).toList(),
        ),
        const SizedBox(height: 12),
        ..._timers.map((t) {
          final mm = t.remaining.inMinutes.toString().padLeft(2, '0');
          final ss = (t.remaining.inSeconds % 60).toString().padLeft(2, '0');
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: GlassSurface(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(t.label, style: const TextStyle(fontWeight: FontWeight.w600)),
                      Text('$mm:$ss', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w700)),
                    ],
                  ),
                  Row(
                    children: [
                      IconButton(
                        onPressed: () => setState(() => t.running = !t.running),
                        icon: Icon(t.running ? Icons.pause : Icons.play_arrow),
                      ),
                      IconButton(
                        onPressed: () => setState(() {
                          t.running = false;
                          t.remaining = t.total;
                        }),
                        icon: const Icon(Icons.refresh),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        }),
      ],
    );
  }

  Widget _buildStopwatchTab() {
    final mins = _swElapsed.inMinutes.toString().padLeft(2, '0');
    final secs = (_swElapsed.inSeconds % 60).toString().padLeft(2, '0');
    final centis = ((_swElapsed.inMilliseconds % 1000) ~/ 10).toString().padLeft(2, '0');

    return GlassSurface(
      child: Column(
        children: [
          Text('$mins:$secs.$centis', style: const TextStyle(fontSize: 44, fontWeight: FontWeight.w700)),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              OutlinedButton(
                onPressed: _swRunning
                    ? () => setState(() => _laps.insert(0, _swElapsed))
                    : () {
                        _swTicker?.cancel();
                        setState(() {
                          _swElapsed = Duration.zero;
                          _laps.clear();
                        });
                      },
                child: Text(_swRunning ? 'Lap' : 'Reset'),
              ),
              const SizedBox(width: 12),
              FilledButton(
                onPressed: _toggleStopwatch,
                child: Text(_swRunning ? 'Pause' : 'Start'),
              ),
            ],
          ),
          if (_laps.isNotEmpty) ...[
            const SizedBox(height: 16),
            ..._laps.asMap().entries.map((e) {
              final d = e.value;
              return ListTile(
                dense: true,
                title: Text('Lap ${_laps.length - e.key}'),
                trailing: Text(
                  '${d.inMinutes.toString().padLeft(2, '0')}:${(d.inSeconds % 60).toString().padLeft(2, '0')}.${((d.inMilliseconds % 1000) ~/ 10).toString().padLeft(2, '0')}',
                ),
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _buildBedtimeTab() {
    return GlassSurface(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Bedtime Schedule', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              Switch(
                value: _bedtimeEnabled,
                onChanged: (v) => setState(() => _bedtimeEnabled = v),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Bedtime'),
            trailing: Text(_bedtime.format(context), style: const TextStyle(fontWeight: FontWeight.w700)),
            onTap: () async {
              final p = await showTimePicker(context: context, initialTime: _bedtime);
              if (p != null) setState(() => _bedtime = p);
            },
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Wake Up'),
            trailing: Text(_wakeTime.format(context), style: const TextStyle(fontWeight: FontWeight.w700)),
            onTap: () async {
              final p = await showTimePicker(context: context, initialTime: _wakeTime);
              if (p != null) setState(() => _wakeTime = p);
            },
          ),
        ],
      ),
    );
  }

  Widget _buildWidgetsTab() {
    return Column(
      children: [
        GlassSurface(
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              SizedBox(
                width: 110,
                height: 110,
                child: CustomPaint(painter: _AnalogPainter(_now, widget.isDark)),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  const Text('Analog Glass Widget', style: TextStyle(fontWeight: FontWeight.w700)),
                  Text(DateFormat('hh:mm a').format(_now), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                  if (_env != null) Text('${_fmtTemp(_env!.tempC)} · AQI ${_env!.usAqi}'),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        GlassSurface(
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Stacked Digital + Weather', style: TextStyle(fontWeight: FontWeight.w700)),
                  Text(DateFormat('EEEE, MMM d').format(_now), style: const TextStyle(fontSize: 12)),
                ],
              ),
              Text(
                _env != null ? _fmtTemp(_env!.tempC) : '--°',
                style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _AnalogPainter extends CustomPainter {
  final DateTime now;
  final bool isDark;
  _AnalogPainter(this.now, this.isDark);

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2 - 4;

    final ringPaint = Paint()
      ..color = isDark ? Colors.white24 : Colors.black12
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    canvas.drawCircle(center, radius, ringPaint);

    final secAngle = (now.second * 6 - 90) * math.pi / 180;
    final minAngle = ((now.minute + now.second / 60) * 6 - 90) * math.pi / 180;
    final hourAngle = (((now.hour % 12) + now.minute / 60) * 30 - 90) * math.pi / 180;

    final hourPaint = Paint()
      ..color = isDark ? Colors.white : Colors.black87
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round;
    final minPaint = Paint()
      ..color = isDark ? Colors.white70 : Colors.black54
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    final secPaint = Paint()
      ..color = const Color(0xFF38BDF8)
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round;

    canvas.drawLine(center, center + Offset(math.cos(hourAngle), math.sin(hourAngle)) * (radius * 0.5), hourPaint);
    canvas.drawLine(center, center + Offset(math.cos(minAngle), math.sin(minAngle)) * (radius * 0.72), minPaint);
    canvas.drawLine(center, center + Offset(math.cos(secAngle), math.sin(secAngle)) * (radius * 0.82), secPaint);
  }

  @override
  bool shouldRepaint(covariant _AnalogPainter oldDelegate) =>
      oldDelegate.now.second != now.second || oldDelegate.isDark != isDark;
}
