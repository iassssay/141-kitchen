import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || '未知錯誤' }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error captured in state for user-visible fallback
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#E8EAE6] p-6">
          <div className="floating-panel max-w-md rounded-[22px] bg-white p-6 text-center">
            <h1 className="text-[18px] font-bold text-[#1C1D1F]">一四一廚房系統載入異常</h1>
            <p className="mt-2 text-[12.5px] text-[#686D76]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-full bg-[#1C1D1F] px-5 py-2 text-[12.5px] font-semibold text-white cursor-pointer"
            >
              重新載入系統
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
