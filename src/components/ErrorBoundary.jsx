import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Erreur interceptée :", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary">
          <h1>Une erreur est survenue</h1>
          <p>{this.state.error?.message}</p>
          <button className="btn" onClick={this.handleReset}>
            Réessayer
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}