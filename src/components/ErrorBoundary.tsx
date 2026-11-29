import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { extractFriendlyFirestoreMessage } from '../lib/shopValidation';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: extractFriendlyFirestoreMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught an error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F2] text-[#1C1917] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#E5DFD3] p-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#1C1917]">
                Something went wrong
              </h1>
              <p className="mt-2 text-base text-[#57534E] leading-relaxed">
                {this.state.message ||
                  'AwaazSaathi ran into an unexpected problem. Your saved shop data is safe.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[52px] px-6 rounded-2xl bg-[#14532D] text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-[#166534] cursor-pointer"
            >
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
              <span>Reload AwaazSaathi</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
