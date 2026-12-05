
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { vi, describe, beforeEach, test, expect } from "vitest";
import AuthenticationPage from "./AuthenticationPage";

// AI used to Render authentication page with React Router
function renderAuthenticationPage(path = "/", action = vi.fn(async () => null)) {
    const router = createMemoryRouter(
        [
            {
                path: "/",
                element: (
                    <>
                        <AuthenticationPage />
                        <LocationDisplay />
                    </>
                ),
                action
            }
        ],
        {
            initialEntries: [path]
        }
    );

    return render(<RouterProvider router={router} />);
}

function LocationDisplay() {
    const location = useLocation();

    return (
        <p data-testid="current-location">
            {location.pathname + location.search}
        </p>
    );
}

//------------

describe("AuthenticationPage Component", () => {

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    test("displays the login form", () => {
        // Arrange

        // Act
        renderAuthenticationPage();

        // Assert
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/password/i)).toBeInTheDocument();

        expect(screen.getByRole("button", {
            name: /log in/i
        })).toBeInTheDocument();

        expect(screen.queryByLabelText(/first name/i)).not.toBeInTheDocument();
        expect(screen.queryByLabelText(/last name/i)).not.toBeInTheDocument();
        expect(screen.queryByRole("radio")).not.toBeInTheDocument();

        expect(screen.getByRole("link", {
            name: /need an account\? sign up/i
        })).toBeInTheDocument();
    });

    test("displays the signup form", () => {
        // Arrange

        // Act
        renderAuthenticationPage("/?mode=signup");

        // Assert
        expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
        expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();
        expect(screen.getByRole("radio", {
             name: /student/i
        })).toBeInTheDocument();
        expect(screen.getByRole("radio", {
             name: /instructor/i
        })).toBeInTheDocument();
        expect(screen.getByRole("button", {
             name: /sign up/i
        })).toBeInTheDocument();
    });

    test("switches from login to signup", async () => {
        // Arrange
        renderAuthenticationPage();

        // Act
        await userEvent.click(screen.getByRole("link", {
            name: /need an account\? sign up/i
        }));

        // Assert
        expect(screen.getByTestId("current-location")).toHaveTextContent("?mode=signup");
        expect(screen.getByRole("heading", { name: /create new user/i })).toBeInTheDocument();
    });

    test("defaults account type to Student", () => {
        // Arrange

        // Act
        renderAuthenticationPage("/?mode=signup");

        // Assert
        expect(screen.getByRole("radio", {
            name: /student/i
        })).toBeChecked();
        expect(screen.getByRole("radio", {
             name: /instructor/i
        })).not.toBeChecked();
    });

    test("allows selecting Instructor as account type", async () => {
        // Arrange
        renderAuthenticationPage("/?mode=signup");

        const studentRadio = screen.getByRole("radio", {
            name: /student/i
        });
        const instructorRadio = screen.getByRole("radio", {
            name: /instructor/i
        });

        // Act
        await userEvent.click(instructorRadio);

        // Assert
        expect(instructorRadio).toBeChecked();
        expect(studentRadio).not.toBeChecked();
    });

    test("updates password character count", async () => {
        // Arrange
        renderAuthenticationPage("/?mode=signup");

        const passwordInput = screen.getByLabelText(/password/i);

        // Act
        await userEvent.type(passwordInput, "MyPassword");

        // Assert
        expect(screen.getByText(/current length: 10/i)).toBeInTheDocument();
    });

    test("disables signup button when password is less than 6 characters", async () => {
        // Arrange
        renderAuthenticationPage("/?mode=signup");

        const passwordInput = screen.getByLabelText(/password/i);
        const signupButton = screen.getByRole("button", { name: /sign up/i });

        // Act
        await userEvent.type(passwordInput, "54321");

        // Assert
        expect(signupButton).toBeDisabled();
    });

    test("enables signup button when password is at least 6 characters", async () => {
        // Arrange
        renderAuthenticationPage("/?mode=signup");

        const passwordInput = screen.getByLabelText(/password/i);
        const signupButton = screen.getByRole("button", { name: /sign up/i });

        // Act
        await userEvent.type(passwordInput, "654321");

        // Assert
        expect(signupButton).toBeEnabled();
        expect(screen.getByText(/current length: 6/i)).toBeInTheDocument();
    });

    test("submits login credentials", async () => {
        // Arrange
        const mockAction = vi.fn(async () => null);

        renderAuthenticationPage("/", mockAction);

        // Act
        await userEvent.type(screen.getByLabelText(/email address/i), "student2@gmail.com");
        await userEvent.type(screen.getByLabelText(/password/i), "Password1@3");

        await userEvent.click(screen.getByRole("button", {
            name: /log in/i
        }));

        // Assert
        expect(mockAction).toHaveBeenCalled();
        
        const request = mockAction.mock.calls[0][0].request;
        const formData = await request.formData();

        expect(formData.get("email")).toBe("student2@gmail.com");
        expect(formData.get("password")).toBe("Password1@3");
    });

    test("submits signup information", async () => {
        // Arrange
        const mockAction = vi.fn(async () => null);

        renderAuthenticationPage("/?mode=signup", mockAction);

        // Act
        await userEvent.type(screen.getByLabelText(/first name/i), "Jack");
        await userEvent.type(screen.getByLabelText(/last name/i), "Sully");
        await userEvent.type(screen.getByLabelText(/email address/i), "jack@gmail.com");
        await userEvent.type(screen.getByLabelText(/password/i), "Password1@3");
        await userEvent.click(screen.getByRole("radio", { name: /instructor/i }));

        await userEvent.click(screen.getByRole("button", { name: /sign up/i }));

        // Assert
        expect(mockAction).toHaveBeenCalled();

        const request = mockAction.mock.calls[0][0].request;
        const formData = await request.formData();

        expect(formData.get("firstName")).toBe("Jack");
        expect(formData.get("lastName")).toBe("Sully");
        expect(formData.get("email")).toBe("jack@gmail.com");
        expect(formData.get("password")).toBe("Password1@3");
        expect(formData.get("role")).toBe("Instructor");
    });

    test("does not submit signup form with missing required fields", async () => {
        // Arrange
        const mockAction = vi.fn(async () => null);

        renderAuthenticationPage("/?mode=signup", mockAction);

        // Act
        await userEvent.click(screen.getByRole("button", {
            name: /sign up/i
        }));

        // Assert
        expect(mockAction).not.toHaveBeenCalled();
    });

    test("displays general error returned from action", async () => {
        // Arrange
        const mockAction = vi.fn(async () => ({
            error: {
                message: "Failed to authenticate"
            }
        }));

        renderAuthenticationPage("/", mockAction);

        // Act
        await userEvent.type(screen.getByLabelText(/email address/i), "student2@gmail.com");
        await userEvent.type(screen.getByLabelText(/password/i), "Password1@3");

        await userEvent.click(screen.getByRole("button", {
            name: /log in/i
        }));

        // Assert
        expect(await screen.findByText("Failed to authenticate")).toBeInTheDocument();
    });

});
