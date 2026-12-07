// Entdecken's weather line and what the weather does to the places' title (docs/tech/WEATHER.md). Keys: t('weather.<key>').
export const de = {
  // The short value, always there when there is a forecast for the day: "4°, Regen". Without a sky only "4°".
  value: '%{temp}°, %{sky}',
  temp: '%{temp}°',
  label: 'Wetter: %{value}',
  sky: { clear: 'klar', partly: 'wolkig', cloudy: 'bedeckt', fog: 'Nebel', wind: 'Sturm', rain: 'Regen', sleet: 'Schneeregen', snow: 'Schnee', hail: 'Hagel', thunder: 'Gewitter' },
  // One sentence beside the value, only in bad or good weather. `day`: a day further out, where "heute" would be wrong.
  bad: { today: 'Drinnen ist heute die bessere Idee.', day: 'Drinnen ist die bessere Idee.' },
  good: { today: 'Draußen ist heute die bessere Idee.', day: 'Draußen ist die bessere Idee.' },
  // The places' title: in the rain today it is feed.rainPlan.
  rainPlanDay: 'Regenplan: drinnen',
  goodPlan: 'Raus mit euch.',
};

export const en: typeof de = {
  value: '%{temp}°, %{sky}',
  temp: '%{temp}°',
  label: 'Weather: %{value}',
  sky: { clear: 'clear', partly: 'some clouds', cloudy: 'overcast', fog: 'fog', wind: 'storm', rain: 'rain', sleet: 'sleet', snow: 'snow', hail: 'hail', thunder: 'thunderstorm' },
  bad: { today: 'Indoors is the better idea today.', day: 'Indoors is the better idea.' },
  good: { today: 'Outdoors is the better idea today.', day: 'Outdoors is the better idea.' },
  rainPlanDay: 'Rain plan: indoors',
  goodPlan: 'Out you go.',
};
