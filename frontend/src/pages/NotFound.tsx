import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { Wordmark } from "../components/Brand";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center">
      <Wordmark subtitle />
      <div className="mt-8 rounded-full bg-slate-100 p-4 text-slate-500">
        <Compass className="h-6 w-6" />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-accent">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">This route is not in the lens.</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The page you requested does not exist. Return to the overview or open the product landing page.
      </p>
      <div className="mt-6 flex gap-2">
        <Link to="/app" className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark">
          <ArrowLeft className="h-4 w-4" /> Overview
        </Link>
        <Link to="/" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Landing page
        </Link>
      </div>
    </div>
  );
}
