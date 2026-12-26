
import { type FormEvent, useState } from "react";
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import { usePuterStore } from "../../lib/puter";
import { convertPdfToImage } from "../../lib/pdf2img";
import { generateUUID } from "../../lib/utils";
import { prepareInstructions } from "../../constants";

const Upload = () => {
    const { fs, ai, kv } = usePuterStore();

    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [file, setFile] = useState<File | null>(null);

    const handleFileSelect = (selectedFile: File | null) => {
        setFile(selectedFile);

        if (selectedFile) {
            console.log("Selected Resume:", selectedFile);
            console.log("File Name:", selectedFile.name);
            console.log("File Size:", selectedFile.size);
            console.log("File Type:", selectedFile.type);
        }
    };

    const handleAnalyze = async ({
                                     companyName,
                                     jobTitle,
                                     jobDescription,
                                     file,
                                 }: {
        companyName: string;
        jobTitle: string;
        jobDescription: string;
        file: File;
    }) => {
        setIsProcessing(true);

        try {
            console.log("Starting Resume Analysis...");
            setStatusText("Uploading the file...");

            // Upload resume
            const uploadedFile = await fs.upload([file]);

            if (!uploadedFile) {
                throw new Error("Failed to upload resume");
            }

            console.log("Uploaded Resume:", uploadedFile);

            // Convert PDF to image
            setStatusText("Converting to image...");

            const imageFile = await convertPdfToImage(file);

            if (!imageFile.file) {
                throw new Error("Failed to convert PDF to image");
            }

            // Upload image
            setStatusText("Uploading image...");

            const uploadedImage = await fs.upload([imageFile.file]);

            if (!uploadedImage) {
                throw new Error("Failed to upload image");
            }

            console.log("Uploaded Image:", uploadedImage);

            // Prepare resume data
            setStatusText("Preparing data...");

            const uuid = generateUUID();

            const data = {
                id: uuid,
                resumePath: uploadedFile.path,
                imagePath: uploadedImage.path,
                companyName,
                jobTitle,
                jobDescription,
                feedback: "",
            };

            await kv.set(
                `resume:${uuid}`,
                JSON.stringify(data)
            );

            // Analyze resume using AI
            setStatusText("Analyzing...");

            const feedback = await ai.feedback(
                uploadedFile.path,
                prepareInstructions({
                    jobTitle,
                    jobDescription,
                })
            );

            if (!feedback) {
                throw new Error("Failed to analyze resume");
            }

            console.log("Raw AI Feedback:", feedback);

            // Extract AI response
            const content = feedback.message.content;

            const feedbackText =
                typeof content === "string"
                    ? content
                    : Array.isArray(content)
                        ? content.map((item) =>
                            typeof item === "string"
                                ? item
                                : item.text || ""
                        ).join("\n")
                        : "";

            if (!feedbackText) {
                throw new Error("AI returned empty feedback");
            }

            // Parse AI response
            const cleanFeedback = feedbackText
                .replace(/```json\s*/gi, "")
                .replace(/```\s*/g, "")
                .trim();

            data.feedback = JSON.parse(cleanFeedback);

            // Save final resume data
            await kv.set(
                `resume:${uuid}`,
                JSON.stringify(data)
            );

            setStatusText("Analysis Complete!");

            // Display complete resume object in browser console
            console.log("================================");
            console.log("RESUME ANALYSIS RESULT:");
            console.log("================================");
            console.log(data);
            console.log("================================");

        } catch (error) {
            console.error("Resume Analysis Error:", error);

            setStatusText(
                error instanceof Error
                    ? `Error: ${error.message}`
                    : "Something went wrong during analysis."
            );

            setIsProcessing(false);
        }
    };

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const formData = new FormData(e.currentTarget);

        const companyName = formData.get("company-name") as string;
        const jobTitle = formData.get("job-title") as string;
        const jobDescription = formData.get("job-description") as string;

        if (!file) {
            alert("Please upload your resume first.");
            return;
        }

        handleAnalyze({
            companyName,
            jobTitle,
            jobDescription,
            file,
        });
    };

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar />

            <section className="main-section">
                <div className="page-heading py-16">
                    <h1>Smart feedback for your dream job</h1>

                    {isProcessing ? (
                        <>
                            <h2>{statusText}</h2>
                            <img
                                src="/images/resume-scan.gif"
                                className="w-full"
                                alt="Resume scanning"
                            />
                        </>
                    ) : (
                        <h2>
                            Drop your resume for an ATS score and improvement tips
                        </h2>
                    )}

                    {!isProcessing && (
                        <form
                            id="upload-form"
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-4 mt-8"
                        >
                            <div className="form-div">
                                <label htmlFor="company-name">
                                    Company Name
                                </label>
                                <input
                                    type="text"
                                    name="company-name"
                                    placeholder="Company Name"
                                    id="company-name"
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="job-title">
                                    Job Title
                                </label>
                                <input
                                    type="text"
                                    name="job-title"
                                    placeholder="Job Title"
                                    id="job-title"
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="job-description">
                                    Job Description
                                </label>
                                <textarea
                                    rows={5}
                                    name="job-description"
                                    placeholder="Job Description"
                                    id="job-description"
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="uploader">
                                    Upload Resume
                                </label>

                                <FileUploader
                                    onFileSelect={handleFileSelect}
                                />
                            </div>

                            <button
                                className="primary-button"
                                type="submit"
                            >
                                Analyze Resume
                            </button>
                        </form>
                    )}
                </div>
            </section>
        </main>
    );
};

export default Upload;
