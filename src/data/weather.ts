export interface HourlyWeather {
  h: number;
  f: number;
  cond: string;
  pop: number;
}

export interface DayForecast {
  day: string;
  highF: number;
  lowF: number;
  cond: string;
}

export interface WeatherData {
  nowF: number;
  highF: number;
  lowF: number;
  condition: string;
  feelsLikeF: number;
  humidity: number;
  wind: number;
  location: string;
  hourly: HourlyWeather[];
  threeDay: DayForecast[];
}

export const weatherData: WeatherData = {
  nowF: 72,
  highF: 78,
  lowF: 61,
  condition: "sunny",
  feelsLikeF: 74,
  humidity: 42,
  wind: 8,
  location: "Brooklyn, NY",
  hourly: [
    { h: 7,  f: 62, cond: "clear",   pop: 0  },
    { h: 8,  f: 65, cond: "clear",   pop: 0  },
    { h: 9,  f: 68, cond: "sunny",   pop: 0  },
    { h: 10, f: 71, cond: "sunny",   pop: 0  },
    { h: 11, f: 74, cond: "sunny",   pop: 0  },
    { h: 12, f: 76, cond: "sunny",   pop: 0  },
    { h: 13, f: 78, cond: "sunny",   pop: 0  },
    { h: 14, f: 78, cond: "partly",  pop: 10 },
    { h: 15, f: 77, cond: "partly",  pop: 20 },
    { h: 16, f: 75, cond: "cloudy",  pop: 30 },
    { h: 17, f: 73, cond: "showers", pop: 60 },
    { h: 18, f: 70, cond: "rain",    pop: 80 },
    { h: 19, f: 67, cond: "showers", pop: 50 },
    { h: 20, f: 65, cond: "cloudy",  pop: 20 },
    { h: 21, f: 64, cond: "clear",   pop: 0  },
    { h: 22, f: 63, cond: "clear",   pop: 0  },
  ],
  threeDay: [
    { day: "Tue", highF: 81, lowF: 64, cond: "sunny"  },
    { day: "Wed", highF: 74, lowF: 60, cond: "rain"   },
    { day: "Thu", highF: 69, lowF: 58, cond: "cloudy" },
  ],
};
