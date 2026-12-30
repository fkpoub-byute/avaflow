import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error?.message || "خطای غیرمنتظره در رابط کاربری رخ داد.";
    try {
      const parsed = JSON.parse(readable);
      if (parsed && typeof parsed.error === "string") {
        readable =
          parsed.error.includes("Missing or insufficient permissions")
            ? "دسترسی به این بخش از داده‌های حساب کاربری مجاز نیست. لطفاً دوباره وارد حساب شوید."
            : parsed.error;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AvaFlow ErrorBoundary:", error, info.componentStack);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#090A0E] text-zinc-100 flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-3xl border border-white/10 bg-[#11131A] p-6 space-y-4 text-center">
            <h1 className="text-lg font-bold">خطایی در اجرای صفحه رخ داد</h1>
            <p className="text-sm text-zinc-400 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-full bg-zinc-100 px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
