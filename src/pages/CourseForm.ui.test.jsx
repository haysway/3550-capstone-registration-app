
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import { vi, describe, beforeEach, test, expect } from "vitest";
import CourseForm from "./CourseForm";
import useHttp from "../hooks/useHttp";

// AI used to mock http callback and render form
vi.mock("../hooks/useHttp", () => ({
    default: vi.fn()
}));

const mockedUseHttp = vi.mocked(useHttp);
const mockedSendRequest = vi.fn();

function renderForm(path = "/instructor/new") {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="/instructor"
                    element={
                        <>
                            <Outlet context={testContext} />
                            <LocationDisplay />
                        </>
                    }
                >
                    <Route path="new" element={<CourseForm />} />
                    <Route path="edit/:courseId" element={<CourseForm />} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

function LocationDisplay() {
    const location = useLocation();
    return <p data-testid="current-location">{location.pathname}</p>;
}

//------------

const testCourse = {
    id: "newCourseID",
    instructorID: "newInstructorID",
    title: "Software Engineering II",
    department: "CS",
    number: "3750",
    days: ["M", "W"],
    startTime: "12:00",
    endTime: "14:00",
    location: "Norda R304",
    seats: 30,
    occupiedSeats: 5,
    credits: 3,
    description: "Engineering and Software"
};

const testStudents = [
    { id: "StudentOneID", firstName: "Jack", lastName: "Sully" },
    { id: "StudentTwoID", firstName: "Time", lastName: "O'Clock" },
];

const testContext = {
    onViewStudents: vi.fn(),
    courses: [testCourse],
    students: [],
    showStudents: false,
    setShowStudents: vi.fn(),
    onRemoveStudent: vi.fn(),
    dashboardError: null,
    isDashboardLoading: false
};

describe("CourseForm Component", () => {

    beforeEach(() => {
        vi.restoreAllMocks();

        testContext.courses = [testCourse];
        testContext.students = [];
        testContext.showStudents = false;
        testContext.dashboardError = null;
        testContext.isDashboardLoading = false;

        localStorage.clear();
        localStorage.setItem("userId", "newInstructorID");
        localStorage.setItem("token", "test-token");

        // Mock useHttp
        mockedUseHttp.mockReturnValue({
            isLoading: false,
            error: null,
            sendRequest: mockedSendRequest
        });

        mockedSendRequest.mockImplementation(async (url, options = {}, applyData) => {
            // Get instructor
            if (url.includes("/users/newInstructorID.json")) {
                applyData?.({ firstName: "Gol D.", lastName: "Fish" });
            }

            // GET course
            if (url.includes("/courses/newCourseID.json") && (!options.method || options.method === "GET")) {
                applyData?.(testCourse);
            }

            // Create or Edit course
            if (options.method === "POST" || options.method === "PATCH") {
                applyData?.();
            }
        });
    });

    test("displays the course form", () => {
        // Arrange

        // Act
        renderForm();

        // Assert
        expect(screen.getByText(/add new course/i)).toBeInTheDocument();
        expect(screen.getByText(/course title/i)).toBeInTheDocument();
        expect(screen.getByText(/department/i)).toBeInTheDocument();
        expect(screen.getByText(/course number/i)).toBeInTheDocument();
        expect(screen.getByText(/start time/i)).toBeInTheDocument();
        expect(screen.getByText(/end time/i)).toBeInTheDocument();
        expect(screen.getByText(/location/i)).toBeInTheDocument();
        expect(screen.getByText(/available seats/i)).toBeInTheDocument();
        expect(screen.getByText(/credits/i)).toBeInTheDocument();
        expect(screen.getByText(/description/i)).toBeInTheDocument();

        expect(screen.getByRole("button", {
            name: /publish course/i
        })).toBeInTheDocument();
    });

    test("creates a course on submission", async () => {
        // Arrange
        renderForm();

        expect(await screen.findByDisplayValue("Gol D. Fish")).toBeInTheDocument();

        // Act
        await userEvent.type(screen.getByLabelText(/course title/i), "Software Engineering II");
        await userEvent.type(screen.getByLabelText(/department/i), "cs");
        await userEvent.type(screen.getByLabelText(/course number/i), "3750");
        await userEvent.type(screen.getByLabelText(/start time/i), "12:00");
        await userEvent.type(screen.getByLabelText(/end time/i), "14:00");
        await userEvent.type(screen.getByLabelText(/location/i), "Norda R304");
        await userEvent.type(screen.getByLabelText(/available seats/i), "30");
        await userEvent.type(screen.getByLabelText(/credits/i), "3");
        await userEvent.click(screen.getByRole("checkbox", { name: /monday/i }));
        await userEvent.click(screen.getByRole("checkbox", { name: /wednesday/i }));
        await userEvent.type(screen.getByLabelText(/description/i), "Engineering and Software");
        await userEvent.click(screen.getByRole("button", { name: /publish course/i }));

        // Assert
        expect(mockedSendRequest).toHaveBeenCalledWith(
            expect.stringContaining("/courses.json"),
            expect.objectContaining({ method: "POST" }),
            expect.any(Function)
        );

        const body = mockedSendRequest.mock.calls.at(-1)[1].body;

        expect(body).toEqual(expect.objectContaining({
            instructorID: "newInstructorID",
            title: "Software Engineering II",
            department: "CS",
            number: "3750",
            days: ["M", "W"],
            startTime: "12:00",
            endTime: "14:00",
            instructor: "Gol D. Fish",
            location: "Norda R304",
            seats: 30,
            credits: 3,
            description: "Engineering and Software",
            occupiedSeats: 0,
            students: []
        }));

        expect(testContext.setShowStudents).toHaveBeenCalledWith(false);
        expect(screen.getByTestId("current-location")).toHaveTextContent("/instructor");
    });

    test("does not create a course if a field is empty", async () => {
        // Arrange
        renderForm();

        // Act
        await userEvent.click(screen.getByRole("button", { name: /publish course/i }));

        // Assert
        expect(mockedSendRequest).not.toHaveBeenCalledWith(
            expect.stringContaining("/courses.json"),
            expect.objectContaining({ method: "POST" }),
            expect.any(Function)
        );
    });

    test("updates selected class days", async () => {
        // Arrange
        renderForm();

        const monday = screen.getByRole("checkbox", { name: /monday/i });
        const friday = screen.getByRole("checkbox", { name: /friday/i });

        // Act
        await userEvent.click(monday);
        await userEvent.click(friday);
        await userEvent.click(monday);

        // Assert
        expect(monday).not.toBeChecked();
        expect(friday).toBeChecked();
    });

    test("loads existing course information", async () => {
        // Arrange
        renderForm("/instructor/edit/newCourseID");

        // Act
        const titleInput = await screen.findByLabelText(/course title/i);

        // Assert
        expect(screen.getByRole("heading", { name: /edit course/i })).toBeInTheDocument();

        expect(titleInput).toHaveValue("Software Engineering II");
        expect(screen.getByLabelText(/department/i)).toHaveValue("CS");
        expect(screen.getByLabelText(/course number/i)).toHaveValue(3750);
        expect(screen.getByLabelText(/start time/i)).toHaveValue("12:00");
        expect(screen.getByLabelText(/end time/i)).toHaveValue("14:00");
        expect(screen.getByLabelText(/location/i)).toHaveValue("Norda R304");
        expect(screen.getByLabelText(/available seats/i)).toHaveValue(30);
        expect(screen.getByLabelText(/credits/i)).toHaveValue(3);
        expect(screen.getByLabelText(/description/i)).toHaveValue("Engineering and Software");
        expect(screen.getByRole("checkbox", { name: /monday/i })).toBeChecked();
        expect(screen.getByRole("checkbox", { name: /wednesday/i })).toBeChecked();
        expect(screen.getByRole("button", { name: /save changes/i })).toBeInTheDocument();
    });

    test("updates an existing course", async () => {
        // Arrange
        renderForm("/instructor/edit/newCourseID");

        const titleInput = await screen.findByLabelText(/course title/i);

        // Act
        await userEvent.clear(titleInput);
        await userEvent.type(titleInput, "Window Applications");
        await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

        // Assert
        expect(mockedSendRequest).toHaveBeenCalledWith(
            expect.stringContaining("/courses/newCourseID.json"),
            expect.objectContaining({ method: "PATCH" }),
            expect.any(Function)
        );

        const body = mockedSendRequest.mock.calls.at(-1)[1].body;

        expect(body).toEqual(expect.objectContaining({
            instructorID: "newInstructorID",
            title: "Window Applications",
            department: "CS",
            number: "3750",
            days: ["M", "W"],
            startTime: "12:00",
            endTime: "14:00",
            instructor: "Gol D. Fish",
            location: "Norda R304",
            seats: 30,
            credits: 3,
            description: "Engineering and Software",
        }));

        expect(screen.getByTestId("current-location")).toHaveTextContent("/instructor");
    });

    test("redirects when instructor does not own the course", async () => {
        // Arrange
        mockedSendRequest.mockImplementation(async (url, options = {}, applyData) => {
            if (url.includes("/courses/newCourseID.json")) {
                applyData?.({ ...testCourse, instructorID: "anotherInstructor" });
            }
            else if (url.includes("/users/newInstructorID.json")) {
                applyData?.({ firstName: "Gol D.", lastName: "Fish" });
            }
        });

        // Act
        renderForm("/instructor/edit/newCourseID");

        // Assert
        expect(screen.getByTestId("current-location")).toHaveTextContent("/instructor");
       
    });

    test("when Cancel is clicked return to dashboard", async () => {
        // Arrange
        renderForm();

        // Act
        await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

        // Assert
        expect(screen.getByTestId("current-location")).toHaveTextContent("/instructor");
    });

    test("invokes callback when View Students is clicked", async () => {
        // Arrange
        renderForm("/instructor/edit/newCourseID");

        // Act
        await userEvent.click(await screen.findByRole("button", { name: /view students/i }));

        // Assert
        expect(testContext.onViewStudents).toHaveBeenCalledWith(testCourse);
    });

    test("displays enrolled students", () => {
        // Arrange
        testContext.showStudents = true;
        testContext.students = testStudents;

        // Act
        renderForm("/instructor/edit/newCourseID");

        // Assert
        expect(screen.getByRole("heading", { name: /enrolled students/i })).toBeInTheDocument();
        expect(screen.getByText("Jack Sully")).toBeInTheDocument();
        expect(screen.getByText("Time O'Clock")).toBeInTheDocument();
        expect(screen.getByText("2")).toBeInTheDocument();
    });

    test("invokes callback when Remove Student is clicked", async () => {
        // Arrange
        testContext.showStudents = true;
        testContext.students = testStudents;
        renderForm("/instructor/edit/newCourseID");

        // Act
        await userEvent.click(screen.getAllByRole("button", { name: /remove student/i })[0]);

        // Assert
        expect(testContext.onRemoveStudent).toHaveBeenCalledWith("StudentOneID", "newCourseID");
    });

    test("displays message when no students are enrolled", () => {
        // Arrange
        testContext.showStudents = true;
        testContext.students = [];

        // Act
        renderForm("/instructor/edit/newCourseID");

        // Assert
        expect(screen.getByText(/no students are currently enrolled/i)).toBeInTheDocument();
    });

    test("displays dashboard error", () => {
        // Arrange
        testContext.dashboardError = "Error Loading";

        // Act
        renderForm();

        // Assert
        expect(screen.getByRole("alert")).toHaveTextContent("Error Loading");
    });

});
