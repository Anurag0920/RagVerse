import React, { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  moduleName?: string;
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Module Error Boundary caught an error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center bg-white border border-rose-200 shadow-sm rounded-2xl min-h-[320px] max-w-lg mx-auto my-8">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-[#FD1843] mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 mb-1.5">
            {this.props.moduleName || 'Module'} encountered an issue
          </h2>
          <p className="text-xs text-slate-600 max-w-md leading-relaxed mb-6">
            An unexpected error occurred while processing this action. The rest of the workspace remains unaffected.
          </p>
          {this.state.error && (
            <div className="w-full bg-rose-50/60 p-3 rounded-lg border border-rose-200 text-[11px] font-mono text-rose-800 mb-6 text-left overflow-x-auto max-h-24">
              {this.state.error.message || String(this.state.error)}
            </div>
          )}
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset {this.props.moduleName || 'Module'}</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
