// The build resolves the upstream include to the four procedures used in batch mode.
const fastTrackLibrary = /*FASTTRACK_SOURCE*/""
function fastTrackScript({start,end,low,high,steps,coeff,count,method,step,heuristics}) {
 return `Extract part: ${start}, ${end}, "rectangular", 1, "yes"
Rename: "vowel"
snd = selected ("Sound")
time_step = ${step / 1000}
enable_F1_frequency_heuristic = 0
maximum_F1_frequency_value = 1200
enable_F1_bandwidth_heuristic = 0
maximum_F1_bandwidth_value = 500
enable_F2_bandwidth_heuristic = 0
maximum_F2_bandwidth_value = 600
enable_F3_bandwidth_heuristic = 0
maximum_F3_bandwidth_value = 900
enable_F4_frequency_heuristic = ${+heuristics}
minimum_F4_frequency_value = 2900
enable_rhotic_heuristic = ${+heuristics}
enable_F3F4_proximity_heuristic = ${+heuristics}
output_pitch = 1
output_intensity = 1
output_harmonicity = 1
output_bandwidth = 1
output_predictions = 1
output_normalized_time = 1
@trackAutoselect: snd, "/tmp", ${low}, ${high}, ${steps}, ${coeff}, ${count}, "${method}", 0, snd, 0, 4000, 2, 2, 0
selectObject: "Formant vowel"
Save as binary file: "/out/winner.Formant"
selectObject: "Table vowel"
Save as binary file: "/out/winner.Table"
Save as comma-separated file: "/out/tracks.csv"
writeInfoLine: trackAutoselect.cutoff, " ", trackAutoselect.winner
for candidate to ${steps}
 appendInfoLine: trackAutoselect.cutoffs#[candidate], " ", trackAutoselect.error#[candidate]
endfor
${fastTrackLibrary}`
}
