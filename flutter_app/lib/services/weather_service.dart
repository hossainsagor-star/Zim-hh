import 'dart:convert';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;

class CitySearchItem {
  final String name;
  final String country;
  final String timezone;
  final double latitude;
  final double longitude;

  const CitySearchItem({
    required this.name,
    required this.country,
    required this.timezone,
    required this.latitude,
    required this.longitude,
  });
}

class EnvironmentSnapshot {
  final String locationName;
  final double tempC;
  final double feelsLikeC;
  final int humidity;
  final double windKmh;
  final int weatherCode;
  final bool isDay;
  final int usAqi;
  final double pm25;
  final double pm10;

  const EnvironmentSnapshot({
    required this.locationName,
    required this.tempC,
    required this.feelsLikeC,
    required this.humidity,
    required this.windKmh,
    required this.weatherCode,
    required this.isDay,
    required this.usAqi,
    required this.pm25,
    required this.pm10,
  });
}

class WeatherService {
  static String describeWeather(int code, bool isDay) {
    if (code == 0) return isDay ? 'Clear Sky' : 'Clear Night';
    if (code == 1 || code == 2) return 'Partly Cloudy';
    if (code == 3) return 'Overcast';
    if (code == 45 || code == 48) return 'Foggy';
    if (code >= 51 && code <= 67) return 'Rain';
    if (code >= 71 && code <= 77) return 'Snow';
    if (code >= 80 && code <= 82) return 'Rain Showers';
    if (code >= 95) return 'Thunderstorm';
    return 'Clear';
  }

  static String describeAqi(int aqi) {
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Sensitive';
    return 'Unhealthy';
  }

  static Future<Position?> tryGetGpsPosition() async {
    try {
      final enabled = await Geolocator.isLocationServiceEnabled();
      if (!enabled) return null;
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied ||
          perm == LocationPermission.deniedForever) {
        return null;
      }
      return await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.low,
          timeLimit: Duration(seconds: 6),
        ),
      );
    } catch (_) {
      return null;
    }
  }

  static Future<EnvironmentSnapshot> fetchEnvironment({
    required double latitude,
    required double longitude,
    required String locationName,
  }) async {
    final forecastUri = Uri.parse(
      'https://api.open-meteo.com/v1/forecast'
      '?latitude=$latitude&longitude=$longitude'
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m'
      '&timezone=auto',
    );
    final aqiUri = Uri.parse(
      'https://air-quality-api.open-meteo.com/v1/air-quality'
      '?latitude=$latitude&longitude=$longitude'
      '&current=us_aqi,pm2_5,pm10&timezone=auto',
    );

    final responses = await Future.wait([
      http.get(forecastUri),
      http.get(aqiUri),
    ]);

    if (responses[0].statusCode != 200) {
      throw Exception('Failed to load weather data');
    }

    final wxJson = jsonDecode(responses[0].body) as Map<String, dynamic>;
    final wx = (wxJson['current'] as Map<String, dynamic>?) ?? {};

    Map<String, dynamic> aq = {};
    if (responses[1].statusCode == 200) {
      final aqJson = jsonDecode(responses[1].body) as Map<String, dynamic>;
      aq = (aqJson['current'] as Map<String, dynamic>?) ?? {};
    }

    return EnvironmentSnapshot(
      locationName: locationName,
      tempC: ((wx['temperature_2m'] as num?) ?? 0).toDouble(),
      feelsLikeC: ((wx['apparent_temperature'] as num?) ?? 0).toDouble(),
      humidity: ((wx['relative_humidity_2m'] as num?) ?? 0).toInt(),
      windKmh: ((wx['wind_speed_10m'] as num?) ?? 0).toDouble(),
      weatherCode: ((wx['weather_code'] as num?) ?? 0).toInt(),
      isDay: ((wx['is_day'] as num?) ?? 1).toInt() == 1,
      usAqi: ((aq['us_aqi'] as num?) ?? 25).toInt(),
      pm25: ((aq['pm2_5'] as num?) ?? 0).toDouble(),
      pm10: ((aq['pm10'] as num?) ?? 0).toDouble(),
    );
  }

  static Future<List<CitySearchItem>> searchCities(String query) async {
    if (query.trim().length < 2) return [];
    final uri = Uri.parse(
      'https://geocoding-api.open-meteo.com/v1/search'
      '?name=${Uri.encodeComponent(query.trim())}&count=6&language=en&format=json',
    );
    final res = await http.get(uri);
    if (res.statusCode != 200) return [];
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final results = (data['results'] as List<dynamic>?) ?? [];
    return results.map((raw) {
      final item = raw as Map<String, dynamic>;
      return CitySearchItem(
        name: (item['name'] as String?) ?? '',
        country: (item['country'] as String?) ?? '',
        timezone: (item['timezone'] as String?) ?? 'UTC',
        latitude: ((item['latitude'] as num?) ?? 0).toDouble(),
        longitude: ((item['longitude'] as num?) ?? 0).toDouble(),
      );
    }).toList();
  }
}
