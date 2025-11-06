#!/usr/bin/env node
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const chalk_1 = __importDefault(require("chalk"));
const commander_1 = require("commander");
const promises_1 = __importDefault(require("fs/promises"));
const ora_1 = __importDefault(require("ora"));
const path_1 = __importDefault(require("path"));
class AspectUI {
    constructor() {
        this.baseUrl = "https://aspect-ui.nafisbd.com";
        this.registryListUrl = `${this.baseUrl}/api/registry/list`;
        this.componentsDir = "components";
        this.libDir = "components/utils";
    }
    /**
     * Detect project language by checking for TypeScript files
     */
    async detectLanguage() {
        try {
            // Check for tsconfig.json
            await promises_1.default.access("tsconfig.json");
            return "typescript";
        }
        catch {
            // Check for TypeScript files in common directories
            const dirsToCheck = ["src", "app", "components", "pages"];
            for (const dir of dirsToCheck) {
                try {
                    const files = await promises_1.default.readdir(dir);
                    const hasTsFiles = files.some((file) => file.endsWith(".ts") || file.endsWith(".tsx"));
                    if (hasTsFiles) {
                        return "typescript";
                    }
                }
                catch {
                    // Directory doesn't exist, continue
                }
            }
        }
        return "javascript";
    }
    /**
     * Load component data from data.json
     */
    async loadComponentData() {
        try {
            const dataPath = path_1.default.join(__dirname, "..", "data.json");
            const data = await promises_1.default.readFile(dataPath, "utf-8");
            return JSON.parse(data);
        }
        catch (error) {
            throw new Error(`Failed to load component data: ${error}`);
        }
    }
    /**
     * Save component files to the project
     */
    async saveComponentFiles(files, language) {
        const targetDir = path_1.default.join(process.cwd(), this.componentsDir, "aspect-ui", "Accordion");
        // Create directory if it doesn't exist
        await promises_1.default.mkdir(targetDir, { recursive: true });
        // Save each file
        for (const file of files) {
            const filePath = path_1.default.join(targetDir, file.filename);
            await promises_1.default.writeFile(filePath, file.content, "utf-8");
        }
        console.log(chalk_1.default.green(`✅ Saved ${files.length} ${language} files to ${targetDir}`));
    }
    /**
     * Install dependencies
     */
    async installDependencies(dependencies) {
        if (dependencies.length === 0)
            return;
        const spinner = (0, ora_1.default)("Installing dependencies...").start();
        try {
            const { execSync } = await Promise.resolve().then(() => __importStar(require("child_process")));
            // Detect package manager
            let packageManager = "npm";
            try {
                await promises_1.default.access("package-lock.json");
                packageManager = "npm";
            }
            catch {
                try {
                    await promises_1.default.access("yarn.lock");
                    packageManager = "yarn";
                }
                catch {
                    try {
                        await promises_1.default.access("pnpm-lock.yaml");
                        packageManager = "pnpm";
                    }
                    catch {
                        packageManager = "npm";
                    }
                }
            }
            const installCmd = packageManager === "yarn"
                ? `yarn add ${dependencies.join(" ")}`
                : packageManager === "pnpm"
                    ? `pnpm add ${dependencies.join(" ")}`
                    : `npm install ${dependencies.join(" ")}`;
            execSync(installCmd, { stdio: "inherit" });
            spinner.succeed("Dependencies installed successfully");
        }
        catch (error) {
            spinner.fail("Failed to install dependencies");
            console.log(chalk_1.default.yellow(`⚠️  Please install dependencies manually: ${dependencies.join(", ")}`));
        }
    }
    /**
     * Save utility files (cn function, etc.)
     */
    async saveUtilFiles(utils) {
        if (!utils.includes("cn"))
            return;
        const utilDir = path_1.default.join(process.cwd(), this.libDir);
        await promises_1.default.mkdir(utilDir, { recursive: true });
        const cnContent = `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`;
        const cnPath = path_1.default.join(utilDir, "cn.ts");
        await promises_1.default.writeFile(cnPath, cnContent, "utf-8");
        console.log(chalk_1.default.green(`✅ Saved utility files to ${utilDir}`));
        // Install required dependencies for cn function
        await this.installDependencies(["clsx", "tailwind-merge"]);
    }
    /**
     * Initialize command handler
     */
    async initCommand(options) {
        const spinner = (0, ora_1.default)("Initializing Aspect UI Accordion...").start();
        try {
            // Determine language
            let language;
            if (options.language) {
                language = options.language.toLowerCase();
                if (language !== "typescript" && language !== "javascript") {
                    throw new Error("Invalid language. Please use 'typescript' or 'javascript'");
                }
                spinner.text = `Using ${language} (specified by user)`;
            }
            else {
                spinner.text = "Detecting project language...";
                language = await this.detectLanguage();
                spinner.text = `Detected ${language}`;
            }
            // Load component data
            spinner.text = "Loading component data...";
            const componentData = await this.loadComponentData();
            // Get files for the detected/specified language
            const files = language === "typescript"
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
            spinner.succeed(chalk_1.default.green.bold("🎉 Aspect UI Accordion initialized successfully!"));
            console.log("\n" + chalk_1.default.cyan("Next steps:"));
            console.log(chalk_1.default.white(`  Import the component: import { Accordion, AccordionItem, AccordionHeader, AccordionContent } from '@/components/aspect-ui/Accordion'`));
        }
        catch (error) {
            spinner.fail("Failed to initialize Aspect UI");
            console.error(chalk_1.default.red(`Error: ${error}`));
            process.exit(1);
        }
    }
    async init() {
        console.log(chalk_1.default.cyan.bold("\n🎨 Aspect UI CLI\n"));
        const run = new commander_1.Command();
        run
            .name("aspect-ui")
            .description("CLI for Aspect UI components")
            .version("1.0.0");
        run
            .command("init")
            .description("Initialize Aspect UI Accordion component in your project")
            .option("-l, --language <language>", "Specify language (typescript or javascript)")
            .action(async (options) => {
            await this.initCommand(options);
        });
        await run.parseAsync(process.argv);
    }
}
new AspectUI().init();
