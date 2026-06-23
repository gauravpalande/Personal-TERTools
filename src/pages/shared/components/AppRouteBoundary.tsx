import { Component, type ErrorInfo, type ReactNode } from "react";

type AppRouteBoundaryProps = {
  children: ReactNode;
  resetKey?: string;
};

type AppRouteBoundaryState = {
  hasError: boolean;
};

export function AppPageLoading() {
  return (
    <div className="h-full w-full flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-4 py-3 text-center shadow-sm">
        <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#0a2a5e]" />
        <p className="text-sm font-medium text-slate-700">Loading...</p>
      </div>
    </div>
  );
}

export class AppRouteBoundary extends Component<
  AppRouteBoundaryProps,
  AppRouteBoundaryState
> {
  state: AppRouteBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppRouteBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: AppRouteBoundaryProps) {
    if (
      this.state.hasError &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[route boundary]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full flex items-center justify-center bg-slate-50 p-4">
          <div className="w-full max-w-md rounded-lg border border-red-200 bg-white px-5 py-4 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Page could not load
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Refresh the page and try again. Other tools are still available
              from the sidebar.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
