module.exports = ({ config }) => {
  const androidMapsKey = process.env.ANDROID_GOOGLE_MAPS_API_KEY;
  return {
    ...config,
    ...(androidMapsKey
      ? {
          android: {
            ...config.android,
            config: {
              ...config.android?.config,
              googleMaps: { apiKey: androidMapsKey },
            },
          },
        }
      : {}),
  };
};
