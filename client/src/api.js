export async function fetchDisruption() {
  const res = await fetch('/api/disruption');
  if (!res.ok) throw new Error('Failed to load disruption context');
  return res.json();
}

export async function rescueTrip(mission) {
  const res = await fetch('/api/rescue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mission }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.detail || 'Rescue request failed');
  return data;
}

export async function refreshOptions() {
  const res = await fetch('/api/refresh', { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.detail || 'Refresh failed');
  return data;
}
