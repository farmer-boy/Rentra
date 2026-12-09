import { useEffect, useState } from 'react';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  return hour < 12
    ? 'Good morning'
    : hour < 18
      ? 'Good afternoon'
      : 'Good evening';
}

export function useTimeGreeting(): string {
  const [greeting, setGreeting] = useState(getTimeGreeting);

  useEffect(() => {
    const timer = window.setInterval(
      () => setGreeting(getTimeGreeting()),
      60_000,
    );
    return () => window.clearInterval(timer);
  }, []);

  return greeting;
}
