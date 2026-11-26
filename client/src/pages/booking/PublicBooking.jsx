import { Link } from "react-router-dom";
import { Footer, PublicNav, UtilityBar } from "../../components/layout/PublicChrome";
import Icon from "../../components/ui/Icon";
import { useDocumentTitle } from "../../utils/hooks";
import BookingFlow from "./BookingFlow";

export default function PublicBooking() {
  useDocumentTitle("Book an appointment");
  return (
    <div>
      <UtilityBar />
      <PublicNav />
      <main className="book-page">
        <div className="container">
          <div className="book-intro">
            <Link to="/" className="btn btn-ghost btn-sm">
              <Icon name="arrow-left" size={16} /> Back to home
            </Link>
            <h1>Book an appointment</h1>
            <p className="muted">It takes about two minutes. You only need an account at the very end.</p>
          </div>
          <BookingFlow />
        </div>
      </main>
      <Footer />
    </div>
  );
}
