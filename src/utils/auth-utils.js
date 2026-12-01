import { redirect } from "react-router-dom";
import { DATABASE_URL } from "./firebase";
// Gets the duration of the token from local storage
export function getTokenDuration(){
    const storedExpiration = localStorage.getItem("expiration");

    if (!storedExpiration)
        return 0;

    const expirationDate = new Date(storedExpiration);
    const now = new Date();
    const duration = expirationDate.getTime() - now.getTime();

    return duration;
}

// Gets the auth token from local storage
export function getAuthToken(){
    const token = localStorage.getItem("token");

    if(!token)
        return null;

    const tokenDuration = getTokenDuration();

    if  (tokenDuration <= 0)
        return "EXPIRED";

    return token;
}

// Uses getAuthToken as Loader function
export function tokenLoader(){
    return getAuthToken();
}

// Uses getAuthToken to check expiration
export function checkAuthLoader(){
    const token = getAuthToken();

    if(!token || token === "EXPIRED"){
        return redirect("/authentication?mode=login");
    }

    return null;
}

// Retrieves the user's actual role from Firebase
async function getUserRole(token) {
    const userId = localStorage.getItem("userId");

    if (!userId)
        return null;

    try {
        const response = await fetch(
            `${DATABASE_URL}/users/${userId}.json?auth=${token}`
        );

        if (!response.ok)
            return null;

        const userData = await response.json();

        return userData?.role ?? null;
    }
    catch {
        return null;
    }
}

// Validates Instructor Authorization
export async function checkInstructorLoader() {
    const authResult = checkAuthLoader();

    if (authResult)
        return authResult;

    const token = getAuthToken();
    const role = await getUserRole(token);

    if (role !== "Instructor")
        return redirect("/");

    return null;
}

// Validates Student Authorization
export async function checkStudentLoader() {
    const authResult = checkAuthLoader();

    if (authResult)
        return authResult;

    const token = getAuthToken();
    const role = await getUserRole(token);

    if (role !== "Student")
        return redirect("/");

    return null;
}