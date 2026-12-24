import { lazy, Suspense, useEffect } from "react";
import { Redirect, Route, Switch } from "wouter";
import { MotionConfig } from "motion/react";
import { LangProvider } from "./lib/lang";
import { splashReady } from "./lib/splash";
import Project from "./pages/Project";
import NotFound from "./pages/not-found";
import HomeLab from "./pages/HomeLab";

const Home = lazy(() => import("./components/home-lab/n11"));

export default function App() {
  useEffect(splashReady, []);
  return (
    <LangProvider>
      <MotionConfig reducedMotion="user">
        <Switch>
          <Route path="/">
            <Suspense fallback={null}>
              <Home />
            </Suspense>
          </Route>
          <Route path="/work/:slug" component={Project} />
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
      </MotionConfig>
    </LangProvider>
  );
}
