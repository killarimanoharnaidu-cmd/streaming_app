import React from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export default function NotFound() {
  return (
    <EmptyState
      icon="compass"
      title="Page not found"
      text="That route does not exist in NovaPlay. Head back to the dashboard or browse the catalogue."
      action={
        <div className="row-actions">
          <Link className="btn btn-primary btn-sm" to="/">
            Go home
          </Link>
          <Link className="btn btn-ghost btn-sm" to="/browse">
            Browse
          </Link>
        </div>
      }
    />
  );
}
