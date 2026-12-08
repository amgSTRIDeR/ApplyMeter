// Applies the saved colour theme before the first paint (see ui/theme/theme.ts).
try {
  const theme = localStorage.getItem('applymeter.theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
} catch {
  // Ignore: the app falls back to the system theme.
}
