
import MainNavigation from "../components/MainNavigation";
import { useLocation } from "react-router-dom";

function ErrorPage() {
    const location = useLocation();

    return (
        <>
            <MainNavigation />

            <main className="dashboard">
                <section className="empty-state">
                    <h1>{location.pathname} isn't a valid page!</h1>
                    <h2>༼ つ ◕_◕ ༽つ If you're looking for a hidden page, give up. </h2>
                    <p>Unable to load page or resource. ¯\_(ツ)_/¯</p>
                </section>
            </main>
        </>
    );
}

export default ErrorPage;
