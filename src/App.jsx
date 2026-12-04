import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import {tokenLoader, checkInstructorLoader, checkStudentLoader} from "./utils/auth-utils.js"
import RootLayout from './pages/RootLayout';
import HomePage from './pages/HomePage.jsx';
import AuthenticationPage from './pages/AuthenticationPage.jsx';
import { authenticationAction } from './pages/authenticationAction.js';
import {action as logoutAction} from "./pages/Logout.jsx";
import './App.css';
import CourseCatalog from './pages/CourseCatalog.jsx';
import CourseForm from "./pages/CourseForm.jsx";
import InstructorDashboard from './components/InstructorDashboard.jsx';
import StudentDashboardPage from './pages/StudentDashboardPage.jsx';
import ErrorPage from './pages/ErrorPage';

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <ErrorPage/>,
    id: "root",
    loader: tokenLoader,
    children: [
      { index: true, element: <HomePage/> },
      { path: "courses", element: <CourseCatalog/>},
      { path: "student", loader: checkStudentLoader, element: <StudentDashboardPage/>},
      { path: "instructor", 
        element: <InstructorDashboard/>,
        loader: checkInstructorLoader,
        children: [
          {
            path: "new",
            element: <CourseForm />,
          },
          {
            path: "edit/:courseId",
            element: <CourseForm />,
          },
        ],
      },
      { path: "authentication", element: <AuthenticationPage />, action: authenticationAction },
      { path: "logout", action: logoutAction },
    ]
  }
]);

export default function App() {
  return <RouterProvider router={router} />
}