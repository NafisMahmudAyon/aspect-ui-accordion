#!/usr/bin/env node

import chalk from "chalk";
import { Command } from "commander";
import fs from "fs/promises";
import ora from "ora";
import path from "path";

interface ComponentFile {
	filename: string;
	url: string;
	content: string;
	success: boolean;
	size: number;
}

interface ComponentData {
	id: string;
	name: string;
	path: string;
	dependencies: string[];
	utils: string[];
	files: {
		javascript: ComponentFile[];
		typescript: ComponentFile[];
	};
}

class AspectUI {
	baseUrl = "https://aspect-ui.nafisbd.com";
	registryListUrl = `${this.baseUrl}/api/registry/list`;
	componentsDir = "components";
	libDir = "components/utils";

	/**
	 * Detect project language by checking for TypeScript files
	 */
	async detectLanguage(): Promise<"typescript" | "javascript"> {
		try {
			// Check for tsconfig.json
			await fs.access("tsconfig.json");
			return "typescript";
		} catch {
			// Check for TypeScript files in common directories
			const dirsToCheck = ["src", "app", "components", "pages"];

			for (const dir of dirsToCheck) {
				try {
					const files = await fs.readdir(dir);
					const hasTsFiles = files.some(
						(file) => file.endsWith(".ts") || file.endsWith(".tsx")
					);
					if (hasTsFiles) {
						return "typescript";
					}
				} catch {
					// Directory doesn't exist, continue
				}
			}
		}

		return "javascript";
	}

	/**
	 * Load component data from data.json
	 */
	async loadComponentData(): Promise<ComponentData> {
		try {
			const dataPath = path.join(__dirname, "..", "data.json");
			const data = await fs.readFile(dataPath, "utf-8");
			return JSON.parse(data);
		} catch (error) {
			throw new Error(`Failed to load component data: ${error}`);
		}
	}

	/**
	 * Save component files to the project
	 */
	async saveComponentFiles(
		files: ComponentFile[],
		language: "typescript" | "javascript"
	): Promise<void> {
		const targetDir = path.join(
			process.cwd(),
			this.componentsDir,
			"aspect-ui",
			"Accordion"
		);

		// Create directory if it doesn't exist
		await fs.mkdir(targetDir, { recursive: true });

		// Save each file
		for (const file of files) {
			const filePath = path.join(targetDir, file.filename);
			await fs.writeFile(filePath, file.content, "utf-8");
		}

		console.log(
			chalk.green(`✅ Saved ${files.length} ${language} files to ${targetDir}`)
		);
	}

	/**
	 * Install dependencies
	 */
	async installDependencies(dependencies: string[]): Promise<void> {
		if (dependencies.length === 0) return;

		const spinner = ora("Installing dependencies...").start();

		try {
			const { execSync } = await import("child_process");

			// Detect package manager
			let packageManager = "npm";
			try {
				await fs.access("package-lock.json");
				packageManager = "npm";
			} catch {
				try {
					await fs.access("yarn.lock");
					packageManager = "yarn";
				} catch {
					try {
						await fs.access("pnpm-lock.yaml");
						packageManager = "pnpm";
					} catch {
						packageManager = "npm";
					}
				}
			}

			const installCmd =
				packageManager === "yarn"
					? `yarn add ${dependencies.join(" ")}`
					: packageManager === "pnpm"
					? `pnpm add ${dependencies.join(" ")}`
					: `npm install ${dependencies.join(" ")}`;

			execSync(installCmd, { stdio: "inherit" });
			spinner.succeed("Dependencies installed successfully");
		} catch (error) {
			spinner.fail("Failed to install dependencies");
			console.log(
				chalk.yellow(
					`⚠️  Please install dependencies manually: ${dependencies.join(", ")}`
				)
			);
		}
	}

	/**
	 * Save utility files (cn function, etc.)
	 */
	async saveUtilFiles(utils: string[]): Promise<void> {
		if (!utils.includes("cn")) return;

		const utilDir = path.join(process.cwd(), this.libDir);
		await fs.mkdir(utilDir, { recursive: true });

		const cnContent = `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`;

		const cnPath = path.join(utilDir, "cn.ts");
		await fs.writeFile(cnPath, cnContent, "utf-8");

		console.log(chalk.green(`✅ Saved utility files to ${utilDir}`));

		// Install required dependencies for cn function
		await this.installDependencies(["clsx", "tailwind-merge"]);
	}

	/**
	 * Initialize command handler
	 */
	async initCommand(options: { language?: string }): Promise<void> {
		const spinner = ora("Initializing Aspect UI Accordion...").start();

		try {
			// Determine language
			let language: "typescript" | "javascript";

			if (options.language) {
				language = options.language.toLowerCase() as
					| "typescript"
					| "javascript";
				if (language !== "typescript" && language !== "javascript") {
					throw new Error(
						"Invalid language. Please use 'typescript' or 'javascript'"
					);
				}
				spinner.text = `Using ${language} (specified by user)`;
			} else {
				spinner.text = "Detecting project language...";
				language = await this.detectLanguage();
				spinner.text = `Detected ${language}`;
			}

			// Load component data
			spinner.text = "Loading component data...";
			const componentData = await this.loadComponentData();

			// Get files for the detected/specified language
			const files =
				language === "typescript"
					? componentData.files.typescript
					: componentData.files.javascript;

			// Save component files
			spinner.text = "Saving component files...";
			await this.saveComponentFiles(files, language);

			// Save utility files
			spinner.text = "Setting up utilities...";
			await this.saveUtilFiles(componentData.utils);

			// Install dependencies
			spinner.text = "Installing dependencies...";
			await this.installDependencies(componentData.dependencies);

			spinner.succeed(
				chalk.green.bold("🎉 Aspect UI Accordion initialized successfully!")
			);

			console.log("\n" + chalk.cyan("Next steps:"));
			console.log(
				chalk.white(
					`  Import the component: import { Accordion, AccordionItem, AccordionHeader, AccordionContent } from '@/components/aspect-ui/Accordion'`
				)
			);
		} catch (error) {
			spinner.fail("Failed to initialize Aspect UI");
			console.error(chalk.red(`Error: ${error}`));
			process.exit(1);
		}
	}

	async init() {
		console.log(chalk.cyan.bold("\n🎨 Aspect UI CLI\n"));
		const run = new Command();

		run
			.name("aspect-ui")
			.description("CLI for Aspect UI components")
			.version("1.0.0");

		run
			.command("init")
			.description("Initialize Aspect UI Accordion component in your project")
			.option(
				"-l, --language <language>",
				"Specify language (typescript or javascript)"
			)
			.action(async (options) => {
				await this.initCommand(options);
			});

		await run.parseAsync(process.argv);
	}
}

new AspectUI().init();
