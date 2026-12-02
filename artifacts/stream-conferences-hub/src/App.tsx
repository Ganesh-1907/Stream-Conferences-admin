import { lazy, Suspense } from 'react';
import { AppStoreProvider, useAppStore } from '@/store/app-store';
import { GlobalModal } from '@/components/global-modal';
import { Header } from '@/components/header';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { useLocation } from 'wouter';
import { ParticipantModal } from '@/components/participant-modal';
import { AssignMentorModal } from '@/components/assign-mentor-modal';
import { ImagePreviewModal } from '@/components/image-preview-modal';
import { Spinner } from '@/components/ui/spinner';

// Lazy-loaded on-demand views: these are only fetched when actually needed,
// keeping the initial bundle small (auth panels, wizard, event page, and tabs).
const LoginPanel = lazy(() => import('@/components/login-panel').then((m) => ({ default: m.LoginPanel })));
const ResetPasswordPanel = lazy(() => import('@/components/reset-password-panel').then((m) => ({ default: m.ResetPasswordPanel })));
const ForceChangePasswordPanel = lazy(() => import('@/components/force-change-password-panel').then((m) => ({ default: m.ForceChangePasswordPanel })));
const Wizard = lazy(() => import('@/components/wizard').then((m) => ({ default: m.Wizard })));
const EventPage = lazy(() => import('@/components/event-page').then((m) => ({ default: m.EventPage })));
const OverviewTab = lazy(() => import('@/components/tabs/overview-tab').then((m) => ({ default: m.OverviewTab })));
const ConferencesTab = lazy(() => import('@/components/tabs/conferences-tab').then((m) => ({ default: m.ConferencesTab })));
const BlogsTab = lazy(() => import('@/components/tabs/blogs-tab').then((m) => ({ default: m.BlogsTab })));
const LiveChatTab = lazy(() => import('@/components/tabs/live-chat-tab').then((m) => ({ default: m.LiveChatTab })));
const UserWebsiteTab = lazy(() => import('@/components/tabs/user-website-tab').then((m) => ({ default: m.UserWebsiteTab })));
const MyProfileTab = lazy(() => import('@/components/tabs/my-profile-tab').then((m) => ({ default: m.MyProfileTab })));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <Spinner className="size-8 text-primary" />
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <Root />
      <GlobalModal />
      <ImagePreviewModal />
    </AppStoreProvider>
  );
}

function Root() {
  const store = useAppStore();
  const [location] = useLocation();
  const isResetRoute = location.startsWith('/reset-password');

  if (!store.user) {
    if (isResetRoute) return <Suspense fallback={<PageLoader />}><ResetPasswordPanel /></Suspense>;
    return <Suspense fallback={<PageLoader />}><LoginPanel /></Suspense>;
  }

  if (store.user.isTempPassword) {
    return <Suspense fallback={<PageLoader />}><ForceChangePasswordPanel /></Suspense>;
  }

  return (
    <div className="site-shell min-h-screen bg-background flex flex-col">
      <Header />
      <Breadcrumbs />

      <div className={`flex-1 w-full px-6 ${!store.eventPage && store.activeTab === 'liveChat' ? 'py-3' : 'py-6'}`}>
        {store.wizardOpen && store.wizardType && (
          <main className="w-full bg-card border border-foreground/10 rounded-2xl p-8 shadow-sm">
            <Suspense fallback={<PageLoader />}>
              <Wizard />
            </Suspense>
          </main>
        )}
        {!store.wizardOpen && store.eventPage && store.eventPageType && (
          <Suspense fallback={<PageLoader />}>
            <EventPage />
          </Suspense>
        )}
        {!store.wizardOpen && !store.eventPage && (
          <main className={`w-full bg-card border border-foreground/10 rounded-2xl shadow-sm ${store.activeTab === 'liveChat' ? 'p-4' : 'p-8'}`}>
            <Suspense fallback={<PageLoader />}>
              <TabPanel />
            </Suspense>
          </main>
        )}
      </div>

      <footer className="footer py-4 mt-auto border-t border-primary/20 dark:border-foreground/10">
        <div className="w-full px-6 text-xs text-white dark:text-foreground font-medium flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>© {new Date().getFullYear()} Stream Conferences. All rights reserved.</span>
          <span className="font-semibold text-white/90 dark:text-foreground/80">Developed by BYV</span>
        </div>
      </footer>

      <ParticipantModal />
      <AssignMentorModal />
    </div>
  );
}

function TabPanel() {
  const store = useAppStore();

  switch (store.activeTab) {
    case 'overview':
      return <OverviewTab />;
    case 'conferences':
      return <ConferencesTab />;
    case 'blogs':
      return <BlogsTab />;
    case 'userWebsite':
    case 'mediaPartners':
    case 'collaborators':
    case 'venues':
    case 'mentors':
    case 'gallery':
    case 'brochure':
    case 'abstractTemplate':
    case 'websiteEnquiries':
    case 'imageGuidelines':
      return <UserWebsiteTab />;
    case 'liveChat':
      return store.user?.role === 'admin' ? <LiveChatTab /> : null;
    case 'profile':
      return <MyProfileTab />;
    default:
      return null;
  }
}
