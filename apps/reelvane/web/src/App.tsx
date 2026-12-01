import { Route, Routes } from "react-router-dom";
import { AppProvider } from "./context/AppState.tsx";
import { SiteLayout } from "./components/SiteChrome.tsx";
import { allStaticPages } from "./data/pages.ts";
import { AdmissionPage } from "./pages/AdmissionPage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { MoviesPage } from "./pages/MoviesPage.tsx";
import { MovieDetailPage } from "./pages/MovieDetailPage.tsx";
import { MovieShowtimesPage } from "./pages/MovieShowtimesPage.tsx";
import { TheatresPage } from "./pages/TheatresPage.tsx";
import { MarketPage } from "./pages/MarketPage.tsx";
import { TheatreLandingPage } from "./pages/TheatreLandingPage.tsx";
import { TheatreShowtimesPage } from "./pages/TheatreShowtimesPage.tsx";
import {
  ConfirmationPage,
  FoodStepPage,
  GuestPage,
  PurchasePage,
  SeatPage,
  ShowtimeRedirect,
  TicketsPage,
} from "./pages/CheckoutPages.tsx";
import { FoodPage } from "./pages/FoodPage.tsx";
import { StubsPage } from "./pages/StubsPage.tsx";
import { AccountPage, JoinPage, SignInPage } from "./pages/AccountPages.tsx";
import { NotFound, StaticPage } from "./pages/StaticPage.tsx";

export function App() {
  return (
    <AppProvider>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/admission" element={<AdmissionPage />} />
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/movies/:slugId" element={<MovieDetailPage />} />
          <Route path="/movies/:slugId/showtimes" element={<MovieShowtimesPage />} />
          <Route path="/movie-theatres" element={<TheatresPage />} />
          <Route path="/movie-theatres/:market" element={<MarketPage />} />
          <Route path="/food-and-drink" element={<FoodPage />} />
          <Route path="/amcstubs" element={<StubsPage />} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/movie-theatres/:market/:theatre" element={<TheatreLandingPage />} />
          {allStaticPages().map((page) => (
            <Route key={page.path} path={page.path} element={<StaticPage />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/movie-theatres/:market/:theatre/showtimes" element={<TheatreShowtimesPage />} />
        <Route path="/showtimes/:id" element={<ShowtimeRedirect />} />
        <Route path="/showtimes/:id/seats" element={<SeatPage />} />
        <Route path="/showtimes/:id/tickets" element={<TicketsPage />} />
        <Route path="/showtimes/:id/food" element={<FoodStepPage />} />
        <Route path="/showtimes/:id/guest" element={<GuestPage />} />
        <Route path="/showtimes/:id/purchase" element={<PurchasePage />} />
        <Route path="/showtimes/:id/confirmation/:orderId" element={<ConfirmationPage />} />
      </Routes>
    </AppProvider>
  );
}
