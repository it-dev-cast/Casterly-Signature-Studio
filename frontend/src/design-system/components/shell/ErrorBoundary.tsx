import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertOctagon } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";

// Gate 1 (Build, Architecture and Runtime Stability, 2026-07-28): the app
// had zero error boundaries anywhere -- an uncaught render-time exception
// in any page or in AppShell itself unmounted the entire React tree with
// no fallback, leaving a blank white screen. This is the one boundary that
// wraps the whole routed app (mounted around <AppRoutes /> in App.tsx), so
// a crash in any single page is contained here instead of taking down
// Login, the sidebar, and every other still-working screen with it.
// Deliberately minimal (no card/gradient treatment) -- this is a stability
// fallback, not a designed screen.
interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error caught by ErrorBoundary:", error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.assign("/");
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-white px-6 text-center dark:bg-gray-950">
          <AlertOctagon className="h-10 w-10 text-ruby-600 dark:text-ruby-400" />
          <div>
            <h1 className="text-headline text-slate-900 dark:text-gray-100">Something went wrong</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
              An unexpected error occurred. Your data is safe — reloading usually resolves this.
            </p>
          </div>
          <Button onClick={this.handleReload}>Reload Renew</Button>
        </div>
      );
    }

    return this.props.children;
  }
}
