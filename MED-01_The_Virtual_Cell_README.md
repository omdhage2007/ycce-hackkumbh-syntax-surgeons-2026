# MED-01: The Virtual Cell

## A Flight Simulator for Living Cells

### Problem Statement

Build an interactive virtual-cell simulator that lets users explore how
a living cell responds to selected biological stimuli, such as drug
compounds or vaccine-related antigens.

The system should represent a simplified cell, simulate selected
biological processes over time, and present the results through
visualizations and charts.

> **Project scope:** This is an educational and research-prototyping
> simulator. Its outputs are model-based predictions, not clinical
> advice or validated predictions of how a real patient will respond.

------------------------------------------------------------------------

## 1. Project Vision

Create a virtual laboratory where a user can:

1.  View a digital representation of a cell.
2.  Select a supported cell type and experiment.
3.  Introduce a stimulus, such as a drug compound or antigen.
4.  Adjust experiment parameters, such as concentration and exposure
    duration.
5.  Run a simulation and observe changes over time.
6.  Review charts and a summary of the simulated response.

The initial prototype will focus on **one cell type and one well-defined
biological experiment** rather than attempting to simulate every process
in a human cell.

## 2. Core Features

### A. Virtual Cell Viewer

-   Display a 2D or 3D cell.
-   Label key structures such as the cell membrane, nucleus, cytoplasm
    and mitochondria.
-   Highlight structures involved in the selected experiment.

### B. Experiment Panel

-   Select an available experiment.
-   Choose a supported stimulus.
-   Set concentration and exposure duration within the supported range.
-   Compare a control condition with a treated condition.

### C. Simulation Engine

-   Represent selected biological processes using documented rules and
    mathematical models.
-   Calculate changes in selected cell-state variables over time.
-   Where suitable data and model access exist, connect a research model
    to estimate changes in gene expression or other molecular
    measurements.
-   Clearly identify assumptions, input data and model limitations.

### D. Results Dashboard

-   Show a timeline of the simulated response.
-   Plot selected measurements over time.
-   Display a concise experiment summary.
-   Compare control and treatment results.
-   Explain which outputs are measured data, model predictions or
    illustrative values.

## 3. Proposed Technical Stack

  -----------------------------------------------------------------------
  Layer                   Proposed Technology     Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                React + TypeScript      User interface and
                                                  experiment controls

  Cell visualization      Three.js                Interactive 3D cell
                                                  view

  Backend                 Python + FastAPI        API and experiment
                                                  management

  Numerical simulation    Python + NumPy          Mathematical
                                                  calculations

  Charts                  Recharts                Response graphs and
                                                  comparisons

  Database                PostgreSQL              Experiment
                                                  configurations and
                                                  saved results
  -----------------------------------------------------------------------

The stack is provisional and may be simplified to meet the hackathon
timeline.

## 4. Research Models to Evaluate

These tools are research references or possible integrations. They do
not automatically provide a complete cell simulator.

  -----------------------------------------------------------------------
  Model or resource                   Potential role in the project
  ----------------------------------- -----------------------------------
  Cell-focused foundation models,     Explore predictions of cellular
  including CellGemma if access and   responses from suitable single-cell
  documentation are available         data and treatment information

  AlphaFold 3                         Explore structures and interactions
                                      involving proteins and other
                                      biomolecules

  AlphaGenome                         Explore how DNA sequence changes
                                      relate to gene regulation and
                                      molecular measurements

  Published cell-signaling models and Define biological mechanisms and
  pathway databases                   equations for the simulation
  -----------------------------------------------------------------------

Before integrating any model, verify its official documentation,
supported inputs and outputs, license, access requirements and compute
needs. Use a hosted demo or research environment first. Do not assume a
model accepts a drug or vaccine name and returns a complete biological
response.

## 5. High-Level Architecture

``` text
User
  |
  v
React + TypeScript Interface
  |
  +----> Three.js Virtual Cell
  |
  v
Python + FastAPI Backend
  |
  v
Experiment and Simulation Engine
  |
  +----> Mathematical / pathway models
  |
  +----> Optional research-model integration
  |
  v
Simulation Results
  |
  v
Charts, timeline, cell visualization and report
```

## 6. Initial Hackathon MVP

The first working version should include:

-   One selected cell type.
-   One documented biological experiment.
-   A virtual cell visualization.
-   A stimulus selector and parameter controls.
-   A simulation that updates cell-state variables over time.
-   At least two response charts.
-   A control-versus-treatment comparison.
-   A short explanation of the biological assumptions and limitations.

A small, scientifically explained simulation is a stronger starting
point than a large interface that presents unsupported predictions.

## 7. Example User Journey

1.  The user opens the virtual laboratory.
2.  The user selects the supported cell type.
3.  The user chooses an available experiment.
4.  The user enters the stimulus concentration and exposure duration.
5.  The user starts the simulation.
6.  The simulator calculates the selected response variables over time.
7.  The user views the cell visualization, charts and experiment
    summary.
8.  The user compares the treated condition with the control condition.

## 8. Scientific Validation and Responsible Use

-   Base biological rules on published research and documented datasets.
-   Record the source and units of input data.
-   Distinguish measured data from simulated or predicted values.
-   Display model assumptions and uncertainty where available.
-   Avoid presenting illustrative scores as clinical measurements.
-   Do not use the prototype to recommend treatments, diagnose disease
    or predict an individual patient's outcome.

## 9. Development Priorities

1.  Select the cell type and biological experiment.
2.  Find a suitable published dataset or documented pathway.
3.  Define the inputs, outputs and mathematical rules.
4.  Build and test the simulation engine.
5.  Connect the engine to the frontend.
6.  Add the virtual cell visualization and charts.
7.  Evaluate whether a research AI model adds useful, verifiable
    predictions.

## 10. Expected Outcome

A working prototype of **The Virtual Cell**, an interactive educational
simulator that demonstrates a selected cellular response through a
digital cell, a documented simulation process and clear visual results.

The long-term direction is to expand the platform with additional cell
types, experiments, biological pathways and validated research-model
integrations.
