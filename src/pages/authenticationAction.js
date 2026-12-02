import { redirect } from "react-router-dom";
import { API_KEY, DATABASE_URL } from "../utils/firebase.js";

export async function authenticationAction({ request }) {
    const searchParams = new URL(request.url).searchParams;
    const mode = searchParams.get("mode") === "signup" ? "signUp" : "signInWithPassword";

    const data = await request.formData();
    const role = data.get("role");
    const authData = {
        email: data.get("email"),
        password: data.get("password"),
        returnSecureToken: true,
    };

    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${mode}?key=${API_KEY}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(authData),
    });

    if ([400, 401, 422, 500].includes(response.status)) return response;
    if (!response.ok) {
        throw new Response(
            JSON.stringify({ message: "Could not authenticate user." }),
            { status: 500 },
        );
    }

    const responseData = await response.json();
    const token = responseData.idToken;
    const userId = responseData.localId;
    let userRole = role;

    if (searchParams.get("mode") === "signup") {
        const userData = {
            firstName: data.get("firstName"),
            lastName: data.get("lastName"),
            email: responseData.email,
            role,
        };
        const databaseResponse = await fetch(`${DATABASE_URL}/users/${userId}.json?auth=${token}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(userData),
        });

        if (!databaseResponse.ok) {
            throw new Response("Saving user Data to database failed", { status: 500 });
        }
    } else {
        const userResponse = await fetch(`${DATABASE_URL}/users/${userId}.json?auth=${token}`);
        if (!userResponse.ok) {
            throw new Response("Could not retrieve user profile.", { status: 500 });
        }
        const userData = await userResponse.json();
        userRole = userData.role;
    }

    localStorage.setItem("role", userRole);
    localStorage.setItem("token", token);
    localStorage.setItem("userId", userId);

    const expiration = new Date();
    const expiresInSeconds = parseInt(responseData.expiresIn, 10) || 3600;
    expiration.setSeconds(expiration.getSeconds() + expiresInSeconds);
    localStorage.setItem("expiration", expiration.toISOString());

    return redirect("/");
}
