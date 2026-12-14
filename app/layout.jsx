import './globals.css';
import './theme.css';
import {ThemeProvider} from '../components/theme-provider';
export const metadata = { title: 'Raat Ka Rason — Your hostel snack stop', description: 'Late-night cravings, sorted. Browse snacks, drinks and instant meals for your hostel.' };
export default function RootLayout({children}) { return <html lang="en" suppressHydrationWarning><body><ThemeProvider>{children}</ThemeProvider></body></html>; }
