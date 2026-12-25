import { lazy, Suspense, useEffect } from "react";
import { Redirect, Route, Switch } from "wouter";
import { MotionConfig } from "motion/react";
import { LangProvider } from "./lib/lang";
import { splashReady } from "./lib/splash";
import Project from "./pages/Project";
import NotFound from "./pages/not-found";
import HomeLab from "./pages/HomeLab";

const Home = lazy(() => import("./components/home-lab/n11"));

/** Beside the page: its effect only runs once the page itself has loaded, so the splash never opens onto nothing. */
function Ready() {
  useEffect(splashReady, []);
  return null;
}

export default function App() {
  return (
    <LangProvider>
      <MotionConfig reducedMotion="user">
        <Suspense fallback={null}>
          <Switch>
            <Route path="/">
              <Home />
            </Route>
            <Route path="/work/:slug">
              <Project />
            </Route>
            <Route path="/lab/home/:id?" component={HomeLab} />
            {/* Addresses of the old project pages, kept so existing links still land somewhere. */}
            <Route path="/AGV-LineFollower">
              <Redirect to="/work/agv-line-follower" replace />
            </Route>
            <Route path="/Bojong-Travel">
              <Redirect to="/work/bojong-travel" replace />
            </Route>
            <Route component={NotFound} />
          </Switch>
          <Ready />
        </Suspense>
      </MotionConfig>
    </LangProvider>
  );
}
