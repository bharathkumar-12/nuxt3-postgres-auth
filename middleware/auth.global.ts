import { safeNext } from '~~/shared/redirect';

export default defineNuxtRouteMiddleware(async (to) => {
  // An address that matches no page is a 404 for everyone. Don't send strangers to sign-in for it.
  if (to.matched.length === 0) return;

  const auth = useAuthStore();
  try {
    await auth.ensureLoaded();
    // The sign-in and sign-up pages (and their layout) need to know about demo mode, open
    // registration and first-user setup before anything renders, or server and browser disagree.
    if (to.meta.public === true) await auth.loadOptions();
  } catch {
    throw createError({ statusCode: 503, message: 'We couldn’t reach the database. Try again in a moment.', fatal: true });
  }

  if (!auth.user && to.meta.public !== true) {
    const next = safeNext(to.fullPath);
    return navigateTo({ path: '/login', query: next && next !== '/' ? { next } : undefined });
  }
  if (auth.user && to.meta.guestOnly === true) {
    return navigateTo(safeNext(to.query.next) ?? '/');
  }
});
