/**
 * A clock that is identical on the server and during hydration (it is serialised with the page),
 * then starts ticking in the browser. Relative times like "3 hours ago" stay hydration-safe.
 */
export function useNow() {
  const now = useState('now', () => Date.now());
  onMounted(() => {
    now.value = Date.now();
    const t = setInterval(() => (now.value = Date.now()), 60_000);
    onBeforeUnmount(() => clearInterval(t));
  });
  return now;
}
