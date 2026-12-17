import { Component } from "react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught an error", error, info);
  }

  render() {
    const message = this.state.error?.message ?? this.props.message;

    if (message) {
      return (
        <div>
          <h2>{message}</h2>
          {this.state.hasError && (
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              try again
            </button>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
