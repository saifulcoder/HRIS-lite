export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn, user } = useUserSession()

  if (!loggedIn.value && to.path !== '/login') {
    return navigateTo('/login')
  }

  if (loggedIn.value && to.path === '/login') {
    return navigateTo('/')
  }

  if (to.meta.requiresPemilik && user.value?.role !== 'pemilik') {
    return navigateTo('/')
  }
})
