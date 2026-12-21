function fetchWebSite(uri, options, messages){

    console.log("Fetch URI:", uri);
    console.log("Fetch Options:", options);
    fetch(uri, options)
        .then(response => {
            // Message in the alert window
            if (response.ok){
                alert(messages.ok);
                // Redirect (redirect case) to the response URL if available, 
                // otherwise use the original URI
                window.location.href = response.url || uri;
                return null;
            }
            else {
                // If the response is not OK, show an error message
                alert(messages.error);
                // Parse the HTML error page returned by the server
                return response.text();
            }
        })
        .then(htmlText => {
            // Replace (render case) the current document's HTML with the error page
            if (htmlText !== null) {
                document.documentElement.innerHTML = htmlText;
            }
        })
        .catch(err => {
            console.log("Fetch error:", err);
            alert(`Fetch error: ${err.message}`);
        });
}

// Handle the form submission for updating a list
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('formUpdateList');
    if (form) {
        // Attach the submit event listener to the form
        form.addEventListener('submit', handleUpdateList);
    }
});

function handleUpdateList(event) {

    event.preventDefault(); // Prevent the default POST form submission

    // Get the update form
    const form = event.currentTarget;

    // Get the list name from the form dataset attribute
    // Corresponds to the data-list-name="{{list.name}}" in the form element in the Handlebars template
    const listName = form.dataset.listName || '';

    // Confirmation window
    if (! confirm(`Do you confirm updating ${listName}?`)) return;

    // URI for the Web site server:
    const uriUpdate = form.getAttribute('action'); // get the form action URI

    const formDataList = new FormData(form);
    // Prepare the body with form data
    const urlencoded = new URLSearchParams(formDataList);

    const options = {
        method: 'PUT',
        body: urlencoded
    };

    // Convert the body to an object
    const urlencodedObj = Object.fromEntries(urlencoded);
    
    // Messages for the fetch function
    const messages = {
        ok: `List '${urlencodedObj.name}' was updated!`,
        error: `List '${listName}' was NOT updated!`
    }

    // Call the fetch web site
    fetchWebSite(uriUpdate, options, messages);
}