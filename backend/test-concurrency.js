async function run() {
  // 1. Login as customer to get fresh JWT
  const loginRes = await fetch("http://localhost:5000/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "uday@test.com", password: "password123" }),
  });
  const { token } = await loginRes.json();

  // 2. Fire 5 IDENTICAL requests at the exact same time (Monday 2026-12-28, 14:00)
  const payload = JSON.stringify({
    serviceId: 1,
    date: "2026-12-28",
    time: "14:00",
    notes: "Concurrency test",
  });

  const requests = Array.from({ length: 5 }, (_, i) =>
    fetch("http://localhost:5000/bookings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: payload,
    }).then(async (r) => ({
      request: i + 1,
      status: r.status,
      body: await r.json(),
    }))
  );

  const results = await Promise.all(requests);
  for (const res of results) {
    console.log(`Req #${res.request} -> HTTP ${res.status}: ${res.body.message}`);
  }
}

run();